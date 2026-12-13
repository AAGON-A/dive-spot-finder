import fetch from 'node-fetch';
import { getDb } from '../db/database.js';
import { config } from '../config.js';
import { rateDays, limitsFor, RECENT_RAIN_MM } from './rating.js';

// Open-Meteo: free, no API key for non-commercial use.
// Marine API: waves, swell, ocean current, sea surface temperature.
// Marine API also gives sea level height, used for high and low tides.
// Forecast API: wind at 10 m (boat ride and surface conditions), air temperature
// at 2 m, rain, cloud cover and weather code (thunderstorms), plus daily sunrise,
// sunset and rain. The weather request includes the past few days so recent
// rain can be shown as a hint about visibility.
// Docs: https://open-meteo.com/en/docs/marine-weather-api
const MARINE_URL = 'https://marine-api.open-meteo.com/v1/marine';
const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast';
const FORECAST_DAYS = 7;

const MARINE_VARS = [
  'wave_height',
  'swell_wave_height',
  'swell_wave_period',
  'ocean_current_velocity',
  'ocean_current_direction',
  'sea_surface_temperature',
  'sea_level_height_msl',
];
const WEATHER_VARS = [
  'wind_speed_10m',
  'wind_gusts_10m',
  'temperature_2m',
  'precipitation',
  'precipitation_probability',
  'cloud_cover',
  'weather_code',
];
const DAILY_VARS = ['sunrise', 'sunset', 'precipitation_sum'];
const PAST_DAYS = 3;

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Open-Meteo error ${res.status} for ${new URL(url).host}`);
  return res.json();
}

/** Fetch 7 days of hourly marine + wind data and merge it by hour. */
export async function fetchOpenMeteo(lat, lng) {
  const common = { latitude: lat, longitude: lng, timezone: 'auto', forecast_days: FORECAST_DAYS };
  const marineQuery = new URLSearchParams({ ...common, hourly: MARINE_VARS.join(','), velocity_unit: 'kn' });
  const weatherQuery = new URLSearchParams({
    ...common,
    hourly: WEATHER_VARS.join(','),
    daily: DAILY_VARS.join(','),
    past_days: PAST_DAYS,
    wind_speed_unit: 'kn',
  });

  const [marine, weather] = await Promise.all([
    getJson(`${MARINE_URL}?${marineQuery}`),
    getJson(`${WEATHER_URL}?${weatherQuery}`),
  ]);

  const w = weather.hourly || {};
  const wx = new Map();
  (w.time || []).forEach((t, i) => {
    wx.set(t, {
      windKn: w.wind_speed_10m?.[i] ?? null,
      gustKn: w.wind_gusts_10m?.[i] ?? null,
      airTempC: w.temperature_2m?.[i] ?? null,
      precipMm: w.precipitation?.[i] ?? null,
      precipProbPct: w.precipitation_probability?.[i] ?? null,
      cloudPct: w.cloud_cover?.[i] ?? null,
      weatherCode: w.weather_code?.[i] ?? null,
    });
  });

  const m = marine.hourly || {};
  const hours = (m.time || []).map((time, i) => ({
    time,
    waveM: m.wave_height?.[i] ?? null,
    swellM: m.swell_wave_height?.[i] ?? null,
    swellPeriodS: m.swell_wave_period?.[i] ?? null,
    currentKn: m.ocean_current_velocity?.[i] ?? null,
    currentDir: m.ocean_current_direction?.[i] ?? null,
    waterTempC: m.sea_surface_temperature?.[i] ?? null,
    seaLevelM: m.sea_level_height_msl?.[i] ?? null,
    windKn: null,
    gustKn: null,
    airTempC: null,
    precipMm: null,
    precipProbPct: null,
    cloudPct: null,
    weatherCode: null,
    ...wx.get(time),
  }));

  const d = weather.daily || {};
  const daily = (d.time || []).map((date, i) => ({
    date,
    sunrise: d.sunrise?.[i]?.slice(11, 16) ?? null,
    sunset: d.sunset?.[i]?.slice(11, 16) ?? null,
    precipMm: d.precipitation_sum?.[i] ?? null,
  }));

  return { hours, daily, timezone: marine.timezone || weather.timezone || null };
}

async function saveForecast(siteId, { hours, daily, timezone }) {
  const db = await getDb();
  await db.batch(
    [
      { sql: 'DELETE FROM forecast_hours WHERE site_id = ?', args: [siteId] },
      { sql: 'DELETE FROM forecast_days WHERE site_id = ?', args: [siteId] },
      ...hours.map((h) => ({
        sql: `INSERT INTO forecast_hours (site_id, time, wave_m, swell_m, swell_period_s, current_kn,
                current_dir, water_temp_c, wind_kn, gust_kn, air_temp_c, sea_level_m, precip_mm,
                precip_prob_pct, cloud_pct, weather_code)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [siteId, h.time, h.waveM, h.swellM, h.swellPeriodS, h.currentKn,
          h.currentDir, h.waterTempC, h.windKn, h.gustKn, h.airTempC, h.seaLevelM, h.precipMm,
          h.precipProbPct, h.cloudPct, h.weatherCode],
      })),
      ...daily.map((d) => ({
        sql: `INSERT INTO forecast_days (site_id, date, sunrise, sunset, precip_mm) VALUES (?, ?, ?, ?, ?)`,
        args: [siteId, d.date, d.sunrise, d.sunset, d.precipMm],
      })),
      {
        sql: `INSERT INTO forecast_fetches (site_id, fetched_at, timezone) VALUES (?, ?, ?)
              ON CONFLICT(site_id) DO UPDATE SET fetched_at = excluded.fetched_at, timezone = excluded.timezone`,
        args: [siteId, new Date().toISOString(), timezone],
      },
    ],
    'write'
  );
}

async function loadForecast(siteId) {
  const db = await getDb();
  const [fetchRes, hoursRes, daysRes] = await db.batch(
    [
      { sql: 'SELECT fetched_at, timezone FROM forecast_fetches WHERE site_id = ?', args: [siteId] },
      { sql: 'SELECT * FROM forecast_hours WHERE site_id = ? ORDER BY time', args: [siteId] },
      { sql: 'SELECT * FROM forecast_days WHERE site_id = ? ORDER BY date', args: [siteId] },
    ],
    'read'
  );
  const fetchRow = fetchRes.rows[0];
  const hours = hoursRes.rows.map((r) => ({
    time: r.time,
    waveM: r.wave_m,
    swellM: r.swell_m,
    swellPeriodS: r.swell_period_s,
    currentKn: r.current_kn,
    currentDir: r.current_dir,
    waterTempC: r.water_temp_c,
    windKn: r.wind_kn,
    gustKn: r.gust_kn,
    airTempC: r.air_temp_c,
    seaLevelM: r.sea_level_m,
    precipMm: r.precip_mm,
    precipProbPct: r.precip_prob_pct,
    cloudPct: r.cloud_pct,
    weatherCode: r.weather_code,
  }));
  const daily = daysRes.rows.map((r) => ({
    date: r.date,
    sunrise: r.sunrise,
    sunset: r.sunset,
    precipMm: r.precip_mm,
  }));
  return { fetchedAt: fetchRow?.fetched_at ?? null, timezone: fetchRow?.timezone ?? null, hours, daily };
}

function isFresh(fetchedAt) {
  if (!fetchedAt) return false;
  return Date.now() - Date.parse(fetchedAt) < config.forecastMaxAgeHours * 3600 * 1000;
}

/** Today's date at the site, as YYYY-MM-DD. */
function localToday(timezone) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: timezone || 'UTC' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * Forecast for one site: reuses the saved copy while it's fresh, otherwise
 * fetches a new one. If the fetch fails, falls back to the saved copy.
 */
export async function getSiteForecast(site, { refresh = false } = {}) {
  let saved = await loadForecast(site.id);
  let error = null;

  // Forecasts saved before daily data (sunrise, rain, tides) was added are refetched once.
  const outdated = saved.hours.length > 0 && saved.daily.length === 0;
  if (refresh || outdated || !isFresh(saved.fetchedAt)) {
    try {
      await saveForecast(site.id, await fetchOpenMeteo(site.lat, site.lng));
      saved = await loadForecast(site.id);
    } catch (err) {
      error = err.message;
      if (!saved.hours.length) throw err;
    }
  }

  const today = localToday(saved.timezone);
  const days = rateDays(site, saved.hours, saved.daily).filter((d) => d.date >= today);

  return {
    siteId: site.id,
    source: 'open-meteo',
    fetchedAt: saved.fetchedAt,
    timezone: saved.timezone,
    stale: Boolean(error),
    error,
    limits: limitsFor(site),
    days,
    hours: saved.hours.filter((h) => h.time.slice(0, 10) >= today),
    recentRainThresholdMm: RECENT_RAIN_MM,
  };
}
