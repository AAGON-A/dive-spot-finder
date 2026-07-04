import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { sitesRouter } from './routes/sites.js';
import { conditionsRouter } from './routes/conditions.js';
import { speciesRouter } from './routes/species.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/sites', sitesRouter);
app.use('/api/conditions', conditionsRouter);
app.use('/api/species', speciesRouter);

app.listen(config.port, () => {
  console.log(`Dive Spot Finder API running on http://localhost:${config.port}`);
});
