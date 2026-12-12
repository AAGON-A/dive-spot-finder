import { getDb } from '../db/database.js';

// Maps between API field names (camelCase) and database columns.
const FIELDS = {
  name: 'name',
  area: 'area',
  region: 'region',
  lat: 'lat',
  lng: 'lng',
  coordsApprox: 'coords_approx',
  siteType: 'site_type',
  entry: 'entry',
  minDepthM: 'min_depth_m',
  maxDepthM: 'max_depth_m',
  level: 'level',
  currents: 'currents',
  hazards: 'hazards',
  marineLife: 'marine_life',
  bestSeason: 'best_season',
  notes: 'notes',
  maxWaveM: 'max_wave_m',
  maxCurrentKn: 'max_current_kn',
  maxWindKn: 'max_wind_kn',
};

const NUMERIC = new Set(['lat', 'lng', 'minDepthM', 'maxDepthM', 'maxWaveM', 'maxCurrentKn', 'maxWindKn']);
const LEVELS = new Set(['beginner', 'intermediate', 'advanced']);
const ENTRIES = new Set(['boat', 'shore']);

export class ValidationError extends Error {}

function fromRow(row) {
  if (!row) return null;
  const site = { id: row.id };
  for (const [key, column] of Object.entries(FIELDS)) site[key] = row[column];
  site.coordsApprox = Boolean(row.coords_approx);
  site.createdAt = row.created_at;
  site.updatedAt = row.updated_at;
  return site;
}

function slugify(name) {
  return String(name)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Clean and validate incoming fields. `partial` allows missing required fields (updates). */
function clean(input, { partial = false } = {}) {
  const out = {};
  for (const key of Object.keys(FIELDS)) {
    if (!(key in input)) continue;
    let value = input[key];
    if (NUMERIC.has(key)) {
      value = value === '' || value == null ? null : Number(value);
      if (value != null && !Number.isFinite(value)) throw new ValidationError(`${key} must be a number`);
    } else if (key === 'coordsApprox') {
      value = value ? 1 : 0;
    } else {
      value = value == null ? '' : String(value).trim();
    }
    out[key] = value;
  }

  if (!partial) {
    if (!out.name) throw new ValidationError('name is required');
    if (out.lat == null || out.lng == null) throw new ValidationError('lat and lng are required');
  }
  if ('name' in out && !out.name) throw new ValidationError('name cannot be empty');
  if (out.lat != null && Math.abs(out.lat) > 90) throw new ValidationError('lat must be between -90 and 90');
  if (out.lng != null && Math.abs(out.lng) > 180) throw new ValidationError('lng must be between -180 and 180');
  if ('level' in out && !LEVELS.has(out.level)) throw new ValidationError('level must be beginner, intermediate or advanced');
  if ('entry' in out && !ENTRIES.has(out.entry)) throw new ValidationError('entry must be boat or shore');
  return out;
}

export function listSites({ query } = {}) {
  const rows = query
    ? getDb()
        .prepare(`SELECT * FROM sites
                  WHERE name LIKE ? OR area LIKE ? OR region LIKE ? OR marine_life LIKE ?
                  ORDER BY region, area, name`)
        .all(...Array(4).fill(`%${query}%`))
    : getDb().prepare('SELECT * FROM sites ORDER BY region, area, name').all();
  return rows.map(fromRow);
}

export function getSite(id) {
  return fromRow(getDb().prepare('SELECT * FROM sites WHERE id = ?').get(id));
}

export function createSite(input) {
  const data = clean(input);
  let id = slugify(data.name) || 'site';
  const base = id;
  for (let i = 2; getSite(id); i++) id = `${base}-${i}`;

  const keys = Object.keys(data);
  const columns = ['id', ...keys.map((k) => FIELDS[k])];
  getDb()
    .prepare(`INSERT INTO sites (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`)
    .run(id, ...keys.map((k) => data[k]));
  return getSite(id);
}

export function updateSite(id, input) {
  if (!getSite(id)) return null;
  const data = clean(input, { partial: true });
  const keys = Object.keys(data);
  if (keys.length) {
    const sets = keys.map((k) => `${FIELDS[k]} = ?`).join(', ');
    getDb()
      .prepare(`UPDATE sites SET ${sets}, updated_at = datetime('now') WHERE id = ?`)
      .run(...keys.map((k) => data[k]), id);
    // New coordinates mean the saved forecast is for the wrong place.
    if ('lat' in data || 'lng' in data) {
      getDb().prepare('DELETE FROM forecast_hours WHERE site_id = ?').run(id);
      getDb().prepare('DELETE FROM forecast_fetches WHERE site_id = ?').run(id);
    }
  }
  return getSite(id);
}

export function deleteSite(id) {
  return getDb().prepare('DELETE FROM sites WHERE id = ?').run(id).changes > 0;
}
