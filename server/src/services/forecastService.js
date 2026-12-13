import fetch from 'node-fetch';
import { getDb } from '../db/database.js';
import { config } from '../config.js';
import { rateDays, limitsFor } from './rating.js';

// Open-Meteo: free, no API key for non-commercial use.
// Marine API: waves, swell, ocean current, sea surface temperature.
// Forecast API: wind at 10 m (boat ride and surface conditions) and air temperature at 2 m.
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
];
const WEATHER_VARS = ['wind_speed_10m', 'wind_gusts_10m', 'temperature_2m'];

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Open-Meteo error ${res.status} for ${new URL(url).host}`);
  return res.json();
}

/** Fetch 7 days of hourly marine + wind data and merge it by hour. */
export async function fetchOpenMeteo(lat, lng) {
  const common = { latitude: lat, longitude: lng, timezone: 'auto', forecast_days: FORECAST_DAYS };
  const marineQuery = new URLSearchParams({ ...common, hourly: MARINE_VARS.join(','), velocity_unit: 'kn' });
  const weatherQuery = new URLSearchParams({ ...common, hourly: WEATHER_VARS.join(','), wind_speed_unit: 'kn' });

  const [marine, weather] = await Promise.all([
    getJson(`${MARINE_URL}?${marineQuery}`),
    getJson(`${WEATHER_URL}?${weatherQuery}`),
  ]);

  const wind = new Map();
  (weather.hourly?.time || []).forEach((t, i) => {
    wind.set(t, {
      windKn: weather.hourly.wind_speed_10m?.[i],
      gustKn: weather.hourly.wind_gusts_10m?.[i],
      airTempC: weather.hourly.temperature_2m?.[i],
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
    windKn: wind.get(time)?.windKn ?? null,
    gustKn: wind.get(time)?.gustKn ?? null,
    airTempC: wind.get(time)?.airTempC ?? null,
  }));

  return { hours, timezone: marine.timezone || weather.timezone || null };
}

async function saveForecast(siteId, { hours, timezone }) {
  const db = await getDb();
  await db.batch(
    [
      { sql: 'DELETE FROM forecast_hours WHERE site_id = ?', args: [siteId] },
      ...hours.map((h) => ({
        sql: `INSERT INTO forecast_hours (site_id, time, wave_m, swell_m, swell_period_s, current_kn,
                current_dir, water_temp_c, wind_kn, gust_kn, air_temp_c)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [siteId, h.time, h.waveM, h.swellM, h.swellPeriodS, h.currentKn,
          h.currentDir, h.waterTempC, h.windKn, h.gustKn, h.airTempC],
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
  const [fetchRes, hoursRes] = await db.batch(
    [
      { sql: 'SELECT fetched_at, timezone FROM forecast_fetches WHERE site_id = ?', args: [siteId] },
      { sql: 'SELECT * FROM forecast_hours WHERE site_id = ? ORDER BY time', args: [siteId] },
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
  }));
  return { fetchedAt: fetchRow?.fetched_at ?? null, timezone: fetchRow?.timezone ?? null, hours };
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

  // Forecasts saved before air temperature was added are refetched once.
  const missingAirTemp = saved.hours.length > 0 && saved.hours.every((h) => h.airTempC == null);
  if (refresh || missingAirTemp || !isFresh(saved.fetchedAt)) {
    try {
      await saveForecast(site.id, await fetchOpenMeteo(site.lat, site.lng));
      saved = await loadForecast(site.id);
    } catch (err) {
      error = err.message;
      if (!saved.hours.length) throw err;
    }
  }

  const today = localToday(saved.timezone);
  const days = rateDays(site, saved.hours).filter((d) => d.date >= today);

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
  };
}
