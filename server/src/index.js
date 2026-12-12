import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { getDb } from './db/database.js';
import { sitesRouter } from './routes/sites.js';

getDb(); // create the database (and seed starter sites) on startup

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/sites', sitesRouter);

app.listen(config.port, () => {
  console.log(`Dive Spot Finder API running on http://localhost:${config.port}`);
});
