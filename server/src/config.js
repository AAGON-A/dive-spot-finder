import 'dotenv/config';
import { fileURLToPath } from 'node:url';

export const config = {
  port: Number(process.env.PORT) || 4000,
  // SQLite file holding dive sites and cached forecasts.
  dbPath: process.env.DB_PATH || fileURLToPath(new URL('../data/divefinder.db', import.meta.url)),
  // How long a saved forecast is reused before fetching a fresh one.
  forecastMaxAgeHours: Number(process.env.FORECAST_MAX_AGE_HOURS) || 3,
};
