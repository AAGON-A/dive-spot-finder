import { Router } from 'express';
import { getConditions } from '../services/conditionsService.js';

export const conditionsRouter = Router();

conditionsRouter.get('/', async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const conditions = await getConditions({ lat, lng });
    res.json(conditions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
