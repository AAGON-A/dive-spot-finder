const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    ...options,
  });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed: ${res.status}`);
  return body;
}

export const listSites = (query) =>
  request(`/sites${query ? `?query=${encodeURIComponent(query)}` : ''}`);

export const getForecast = (id, { refresh = false } = {}) =>
  request(`/sites/${id}/forecast${refresh ? '?refresh=1' : ''}`);

export const getSpecies = (id) => request(`/sites/${id}/species`);

export const createSite = (site) =>
  request('/sites', { method: 'POST', body: JSON.stringify(site) });

export const updateSite = (id, site) =>
  request(`/sites/${id}`, { method: 'PUT', body: JSON.stringify(site) });

export const deleteSite = (id) => request(`/sites/${id}`, { method: 'DELETE' });
