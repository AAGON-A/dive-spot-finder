const BASE = '/api';

async function getJson(path) {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

export function searchSites(query) {
  const q = query ? `?query=${encodeURIComponent(query)}` : '';
  return getJson(`/sites${q}`);
}

export function getConditions(lat, lng) {
  return getJson(`/conditions?lat=${lat}&lng=${lng}`);
}

export function getSpecies(lat, lng) {
  return getJson(`/species?lat=${lat}&lng=${lng}`);
}
