import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { config } from '../config.js';
import { COIBA_SITES } from '../data/coibaSites.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS sites (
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
);

CREATE TABLE IF NOT EXISTS forecast_hours (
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
  PRIMARY KEY (site_id, time)
);

CREATE TABLE IF NOT EXISTS forecast_fetches (
  site_id         TEXT PRIMARY KEY REFERENCES sites(id) ON DELETE CASCADE,
  fetched_at      TEXT NOT NULL,
  timezone        TEXT
);
`;

let db;

export function getDb() {
  if (db) return db;
  if (config.dbPath !== ':memory:') mkdirSync(dirname(config.dbPath), { recursive: true });
  db = new DatabaseSync(config.dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  seedIfEmpty(db);
  return db;
}

function seedIfEmpty(database) {
  const { n } = database.prepare('SELECT COUNT(*) AS n FROM sites').get();
  if (n > 0) return;
  // First run: start the database with the Coiba starter sites.
  const insert = database.prepare(`
    INSERT INTO sites (id, name, area, region, lat, lng, coords_approx, site_type, entry,
      min_depth_m, max_depth_m, level, currents, hazards, marine_life, best_season, notes)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  database.exec('BEGIN');
  for (const s of COIBA_SITES) {
    insert.run(s.id, s.name, s.area, s.region, s.lat, s.lng, s.siteType, s.entry,
      s.minDepthM, s.maxDepthM, s.level, s.currents, s.hazards, s.marineLife, s.bestSeason, s.notes);
  }
  database.exec('COMMIT');
}
