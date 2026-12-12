import fetch from 'node-fetch';
import { config } from '../config.js';

// Note: Stormglass's `visibility` is horizontal *atmospheric* visibility in km
// (how far you can see through the air), not underwater visibility, so we
// don't request it. No forecast API measures water clarity; that will come
// from divers' own reports later.
const PARAMS = ['waterTemperature', 'currentSpeed', 'currentDirection', 'waveHeight'];

const HOUR_MS = 60 * 60 * 1000;

/**
 * Pick the forecast hour closest to `now` from a Stormglass `hours` array.
 * Stormglass returns hourly entries starting at the first requested hour, so
 * hours[0] is not "now" (by default it is midnight UTC of the current day).
 */
export function selectCurrentHour(hours, now = new Date()) {
  if (!Array.isArray(hours) || hours.length === 0) return null;
  const target = now.getTime();
  let best = null;
  let bestDiff = Infinity;
  for (const hour of hours) {
    const t = Date.parse(hour?.time);
    if (Number.isNaN(t)) continue;
    const diff = Math.abs(t - target);
    if (diff < bestDiff) {
      best = hour;
      bestDiff = diff;
    }
  }
  return best;
}

/**
 * Get current water conditions for a coordinate from Stormglass.
 * Falls back to a clearly-labeled mock response if no API key is set,
 * so the frontend can be built before you sign up for a key.
 */
export async function getConditions({ lat, lng }, now = new Date()) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('lat and lng are required');
  }

  const base = {
    lat,
    lng,
    // Underwater visibility isn't available from any forecast source yet.
    visibilityM: null,
  };

  if (!config.stormglassApiKey) {
    return {
      ...base,
      source: 'mock',
      waterTemperatureC: 24,
      currentSpeedMs: 0.2,
      currentDirectionDeg: 90,
      waveHeightM: 0.5,
      time: now.toISOString(),
      note: 'Set STORMGLASS_API_KEY in server/.env to get real data.',
    };
  }

  // Ask only for a window around the current hour, then pick the closest one.
  const start = new Date(now.getTime() - HOUR_MS).toISOString();
  const end = new Date(now.getTime() + HOUR_MS).toISOString();
  const query = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    params: PARAMS.join(','),
    start,
    end,
  });
  const res = await fetch(`https://api.stormglass.io/v2/weather/point?${query}`, {
    headers: { Authorization: config.stormglassApiKey },
  });

  if (!res.ok) {
    throw new Error(`Stormglass API error: ${res.status}`);
  }

  const data = await res.json();
  const current = selectCurrentHour(data.hours, now) || {};

  return {
    ...base,
    source: 'stormglass',
    waterTemperatureC: current.waterTemperature?.sg ?? null,
    currentSpeedMs: current.currentSpeed?.sg ?? null,
    currentDirectionDeg: current.currentDirection?.sg ?? null,
    waveHeightM: current.waveHeight?.sg ?? null,
    time: current.time ?? null,
  };
}
