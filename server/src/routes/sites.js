import { Router } from 'express';
import {
  listSites,
  getSite,
  createSite,
  updateSite,
  deleteSite,
  ValidationError,
} from '../services/sitesService.js';
import { getSiteForecast } from '../services/forecastService.js';
import { getNearbySpecies } from '../services/speciesService.js';
import { requireAdmin } from '../auth.js';

export const sitesRouter = Router();

// Wraps async handlers so errors reach the error middleware below.
const handle = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

async function findSite(req, res) {
  const site = await getSite(req.params.id);
  if (!site) res.status(404).json({ error: 'Site not found' });
  return site;
}

// List sites, each with today's rating (forecasts are cached, so this is cheap after the first load).
sitesRouter.get('/', handle(async (req, res) => {
  const sites = await listSites({ query: req.query.query });
  const withToday = await Promise.all(
    sites.map(async (site) => {
      try {
        const forecast = await getSiteForecast(site);
        return { ...site, today: forecast.days[0] ?? null };
      } catch {
        return { ...site, today: null };
      }
    })
  );
  res.json(withToday);
}));

sitesRouter.post('/', requireAdmin, handle(async (req, res) => {
  res.status(201).json(await createSite(req.body || {}));
}));

sitesRouter.get('/:id', handle(async (req, res) => {
  const site = await findSite(req, res);
  if (site) res.json(site);
}));

sitesRouter.put('/:id', requireAdmin, handle(async (req, res) => {
  const site = await updateSite(req.params.id, req.body || {});
  if (!site) return res.status(404).json({ error: 'Site not found' });
  res.json(site);
}));

sitesRouter.delete('/:id', requireAdmin, handle(async (req, res) => {
  if (!(await deleteSite(req.params.id))) return res.status(404).json({ error: 'Site not found' });
  res.status(204).end();
}));

sitesRouter.get('/:id/forecast', handle(async (req, res) => {
  const site = await findSite(req, res);
  if (site) res.json(await getSiteForecast(site, { refresh: req.query.refresh === '1' }));
}));

sitesRouter.get('/:id/species', handle(async (req, res) => {
  const site = await findSite(req, res);
  if (site) res.json(await getNearbySpecies({ lat: site.lat, lng: site.lng }));
}));

// eslint-disable-next-line no-unused-vars
sitesRouter.use((err, req, res, next) => {
  if (err instanceof ValidationError) return res.status(400).json({ error: err.message });
  console.error(err);
  res.status(502).json({ error: err.message });
});
