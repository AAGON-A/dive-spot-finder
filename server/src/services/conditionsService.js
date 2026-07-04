import fetch from 'node-fetch';
import { config } from '../config.js';

const PARAMS = ['waterTemperature', 'currentSpeed', 'currentDirection', 'visibility', 'waveHeight'];

/**
 * Get current/forecast water conditions for a coordinate from Stormglass.
 * Falls back to a clearly-labeled mock response if no API key is set,
 * so the frontend can be built before you sign up for a key.
 */
export async function getConditions({ lat, lng }) {
  if (!lat || !lng) {
    throw new Error('lat and lng are required');
  }

  if (!config.stormglassApiKey) {
    return {
      source: 'mock',
      lat,
      lng,
      waterTemperatureC: 24,
      currentSpeedMs: 0.2,
      currentDirectionDeg: 90,
      visibilityM: 15,
      waveHeightM: 0.5,
      note: 'Set STORMGLASS_API_KEY in server/.env to get real data.',
    };
  }

  const url = `https://api.stormglass.io/v2/weather/point?lat=${lat}&lng=${lng}&params=${PARAMS.join(',')}`;
  const res = await fetch(url, {
    headers: { Authorization: config.stormglassApiKey },
  });

  if (!res.ok) {
    throw new Error(`Stormglass API error: ${res.status}`);
  }

  const data = await res.json();
  const current = data.hours?.[0] || {};

  return {
    source: 'stormglass',
    lat,
    lng,
    waterTemperatureC: current.waterTemperature?.sg ?? null,
    currentSpeedMs: current.currentSpeed?.sg ?? null,
    currentDirectionDeg: current.currentDirection?.sg ?? null,
    visibilityM: current.visibility?.sg ?? null,
    waveHeightM: current.waveHeight?.sg ?? null,
    time: current.time ?? null,
  };
}
