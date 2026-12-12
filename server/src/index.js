import { config } from './config.js';
import { getDb } from './db/database.js';
import { app } from './app.js';

// Local development server. On Vercel, api/index.js serves the same app.
await getDb(); // create the database (and seed starter sites) before taking requests

app.listen(config.port, () => {
  console.log(`Dive Spot Finder API running on http://localhost:${config.port}`);
});
