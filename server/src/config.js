import 'dotenv/config';
import { fileURLToPath } from 'node:url';

export const config = {
  port: Number(process.env.PORT) || 4000,
  // Local SQLite file, used when no Turso database is configured.
  dbPath: process.env.DB_PATH || fileURLToPath(new URL('../data/divefinder.db', import.meta.url)),
  // Hosted database for the deployed app (https://turso.tech).
  tursoUrl: process.env.TURSO_DATABASE_URL || '',
  tursoAuthToken: process.env.TURSO_AUTH_TOKEN || '',
  // Password needed to add, edit or delete sites. Empty = no password (local use).
  adminPassword: process.env.ADMIN_PASSWORD || '',
  // How long a saved forecast is reused before fetching a new one.
  forecastMaxAgeHours: Number(process.env.FORECAST_MAX_AGE_HOURS) || 3,
};
