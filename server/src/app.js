import express from 'express';
import cors from 'cors';
import { sitesRouter } from './routes/sites.js';
import { isAdmin } from './auth.js';

// The Express app, shared by the local server (index.js) and Vercel (api/index.js).
export const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Lets the page check a password before showing edit controls.
app.get('/api/auth', (req, res) => {
  if (isAdmin(req)) return res.json({ ok: true });
  res.status(401).json({ error: 'Wrong password' });
});

app.use('/api/sites', sitesRouter);

export default app;
