import { Router } from 'express';
import { getNearbySpecies } from '../services/speciesService.js';

export const speciesRouter = Router();

speciesRouter.get('/', async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const species = await getNearbySpecies({ lat, lng });
    res.json(species);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
