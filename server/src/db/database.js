import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { config } from '../config.js';
import { COIBA_SITES } from '../data/coibaSites.js';

// One SQLite database, two ways to reach it:
// - locally: a file (server/data/divefinder.db by default)
// - deployed: a hosted Turso database (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN)
// Both speak the same SQL through @libsql/client.

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS sites (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    area            TEXT NOT NULL DEFAULT '',
    region          TEXT NOT NULL DEFAULT '',
    lat             REAL NOT NULL,
    lng             REAL NOT NULL,
    coords_approx   INTEGER NOT NULL DEFAULT 0,
    site_type       TEXT NOT NULL DEFAULT '',
    entry           TEXT NOT NULL DEFAULT 'boat',
    min_depth_m     REAL,
    max_depth_m     REAL,
    level           TEXT NOT NULL DEFAULT 'intermediate',
    currents        TEXT NOT NULL DEFAULT '',
    hazards         TEXT NOT NULL DEFAULT '',
    marine_life     TEXT NOT NULL DEFAULT '',
    best_season     TEXT NOT NULL DEFAULT '',
    notes           TEXT NOT NULL DEFAULT '',
    max_wave_m      REAL,
    max_current_kn  REAL,
    max_wind_kn     REAL,
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS forecast_hours (
    site_id         TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
    time            TEXT NOT NULL,           -- local time at the site, ISO without offset
    wave_m          REAL,
    swell_m         REAL,
    swell_period_s  REAL,
    current_kn      REAL,
    current_dir     REAL,
    water_temp_c    REAL,
    wind_kn         REAL,
    gust_kn         REAL,
    air_temp_c      REAL,
    sea_level_m     REAL,
    precip_mm       REAL,
    precip_prob_pct REAL,
    cloud_pct       REAL,
    weather_code    INTEGER,
    PRIMARY KEY (site_id, time)
  )`,
  `CREATE TABLE IF NOT EXISTS forecast_days (
    site_id         TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
    date            TEXT NOT NULL,           -- local date at the site, includes a few past days
    sunrise         TEXT,                    -- local HH:MM
    sunset          TEXT,
    precip_mm       REAL,
    PRIMARY KEY (site_id, date)
  )`,
  `CREATE TABLE IF NOT EXISTS forecast_fetches (
    site_id         TEXT PRIMARY KEY REFERENCES sites(id) ON DELETE CASCADE,
    fetched_at      TEXT NOT NULL,
    timezone        TEXT
  )`,
];

let ready;

async function connect() {
  if (config.tursoUrl) {
    // The web client talks to Turso over HTTP and needs no native code (works on Vercel).
    const { createClient } = await import('@libsql/client/web');
    return createClient({ url: config.tursoUrl, authToken: config.tursoAuthToken });
  }
  const { createClient } = await import('@libsql/client');
  if (config.dbPath === ':memory:') return createClient({ url: ':memory:' });
  mkdirSync(dirname(config.dbPath), { recursive: true });
  return createClient({ url: `file:${config.dbPath}` });
}

async function init() {
  const db = await connect();
  await db.execute('PRAGMA foreign_keys = ON');
  await db.batch(SCHEMA, 'write');
  await migrate(db);
  await seedIfEmpty(db);
  return db;
}

// Columns added after the first release; older databases get them here.
const ADDED_COLUMNS = [
  ['forecast_hours', 'air_temp_c', 'REAL'],
  ['forecast_hours', 'sea_level_m', 'REAL'],
  ['forecast_hours', 'precip_mm', 'REAL'],
  ['forecast_hours', 'precip_prob_pct', 'REAL'],
  ['forecast_hours', 'cloud_pct', 'REAL'],
  ['forecast_hours', 'weather_code', 'INTEGER'],
];

async function migrate(db) {
  for (const [table, column, type] of ADDED_COLUMNS) {
    const { rows } = await db.execute(`PRAGMA table_info(${table})`);
    if (!rows.some((r) => r.name === column)) {
      await db.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
    }
  }
}

/** The database client, created (and seeded on first run) once per process. */
export function getDb() {
  if (!ready) {
    ready = init().catch((err) => {
      ready = undefined; // let the next request try again
      throw err;
    });
  }
  return ready;
}

async function seedIfEmpty(db) {
  const { rows } = await db.execute('SELECT COUNT(*) AS n FROM sites');
  if (Number(rows[0].n) > 0) return;
  // First run: start the database with the Coiba starter sites.
  await db.batch(
    COIBA_SITES.map((s) => ({
      sql: `INSERT OR IGNORE INTO sites (id, name, area, region, lat, lng, coords_approx, site_type, entry,
              min_depth_m, max_depth_m, level, currents, hazards, marine_life, best_season, notes)
            VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [s.id, s.name, s.area, s.region, s.lat, s.lng, s.siteType, s.entry,
        s.minDepthM, s.maxDepthM, s.level, s.currents, s.hazards, s.marineLife, s.bestSeason, s.notes],
    })),
    'write'
  );
}
