import { Router } from 'express';
import { searchDiveSites, getDiveSiteById } from '../services/diveSiteService.js';

export const sitesRouter = Router();

sitesRouter.get('/', async (req, res) => {
  try {
    const sites = await searchDiveSites({ query: req.query.query });
    res.json(sites);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

sitesRouter.get('/:id', async (req, res) => {
  try {
    const site = await getDiveSiteById(req.params.id);
    if (!site) return res.status(404).json({ error: 'Site not found' });
    res.json(site);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
