const BASE = '/api';

const PASSWORD_KEY = 'divefinder.adminPassword';

async function request(path, options = {}) {
  const headers = {};
  if (options.body) headers['Content-Type'] = 'application/json';
  const password = localStorage.getItem(PASSWORD_KEY);
  if (password) headers['X-Admin-Password'] = password;
  const res = await fetch(`${BASE}${path}`, { ...options, headers, signal: options.signal });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed: ${res.status}`);
  return body;
}

// ---- Offline copies ----
// Every site list, forecast and species list we load is also saved on the
// phone. When there's no signal (or it's too weak to answer in time) we show
// the saved copy instead and say when it was saved.

const SAVED_PREFIX = 'divefinder.saved:';
const LOAD_TIMEOUT_MS = 12000;

function saveCopy(key, data) {
  try {
    localStorage.setItem(SAVED_PREFIX + key, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Storage full or unavailable: the app still works, just not offline.
  }
}

function readCopy(key) {
  try {
    return JSON.parse(localStorage.getItem(SAVED_PREFIX + key));
  } catch {
    return null;
  }
}

/**
 * Loads `path` and saves a copy. If loading fails and a saved copy exists,
 * returns that instead. Resolves to { data, savedAt }, where savedAt is null
 * for fresh data and the save time (ms) for a saved copy.
 */
async function loadWithCopy(path, key = path, fallback) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOAD_TIMEOUT_MS);
  try {
    const data = await request(path, { signal: controller.signal });
    saveCopy(key, data);
    return { data, savedAt: null };
  } catch (err) {
    const saved = readCopy(key) || fallback?.();
    if (saved) return saved;
    if (!navigator.onLine || err.name === 'AbortError' || err instanceof TypeError) {
      throw new Error("No signal, and this hasn't been saved on this phone yet.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function matchesQuery(site, query) {
  const q = query.toLowerCase();
  return [site.name, site.area, site.region, site.marineLife, site.notes]
    .some((field) => field && String(field).toLowerCase().includes(q));
}

/** Resolves to { data: sites, savedAt }. */
export function listSites(query) {
  if (!query) return loadWithCopy('/sites');
  // Offline search: filter the saved full list when this search wasn't saved.
  return loadWithCopy(`/sites?query=${encodeURIComponent(query)}`, `/sites?query=${query}`, () => {
    const all = readCopy('/sites');
    return all && { ...all, data: all.data.filter((s) => matchesQuery(s, query)) };
  });
}

/** Resolves to { data: forecast, savedAt }. */
export const getForecast = (id) => loadWithCopy(`/sites/${id}/forecast`);

/** Resolves to { data: species, savedAt }. */
export const getSpecies = (id) => loadWithCopy(`/sites/${id}/species`);

const PREFETCH_KEY = 'divefinder.lastSavedAll';
const PREFETCH_EVERY_MS = 30 * 60 * 1000;

/**
 * Saves the forecast and marine life for every site in the background, so all
 * of them can be opened later without signal. Runs at most every 30 minutes.
 */
export async function saveAllForOffline(sites) {
  const last = Number(localStorage.getItem(PREFETCH_KEY) || 0);
  if (Date.now() - last < PREFETCH_EVERY_MS || !navigator.onLine) return;
  localStorage.setItem(PREFETCH_KEY, String(Date.now()));
  for (const site of sites) {
    try {
      await request(`/sites/${site.id}/forecast`).then((d) => saveCopy(`/sites/${site.id}/forecast`, d));
      await request(`/sites/${site.id}/species`).then((d) => saveCopy(`/sites/${site.id}/species`, d));
    } catch {
      // Lost signal part-way: whatever was saved so far is kept.
      return;
    }
  }
}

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
