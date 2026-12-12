const BASE = '/api';

const PASSWORD_KEY = 'divefinder.adminPassword';

async function request(path, options = {}) {
  const headers = {};
  if (options.body) headers['Content-Type'] = 'application/json';
  const password = localStorage.getItem(PASSWORD_KEY);
  if (password) headers['X-Admin-Password'] = password;
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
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

/**
 * Make sure we can change sites: checks the saved password (or none, when the
 * server has no password set) and otherwise asks for one. Returns true if allowed.
 */
export async function ensureAdmin() {
  for (let attempt = 0; ; attempt++) {
    try {
      await request('/auth');
      return true;
    } catch {
      if (attempt === 3) return false;
      const entered = window.prompt(attempt ? 'Wrong password. Try again:' : 'Password to change dive sites:');
      if (entered == null) return false;
      localStorage.setItem(PASSWORD_KEY, entered);
    }
  }
}
