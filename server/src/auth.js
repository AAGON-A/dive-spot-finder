import { timingSafeEqual, createHash } from 'node:crypto';
import { config } from './config.js';

// Adding, editing and deleting sites needs the admin password (ADMIN_PASSWORD),
// sent in the X-Admin-Password header. With no password set (local use),
// everything is allowed.

const digest = (value) => createHash('sha256').update(String(value)).digest();

export function isAdmin(req) {
  if (!config.adminPassword) return true;
  const given = req.get('x-admin-password');
  if (!given) return false;
  return timingSafeEqual(digest(given), digest(config.adminPassword));
}

export function requireAdmin(req, res, next) {
  if (isAdmin(req)) return next();
  res.status(401).json({ error: 'Password required to change sites' });
}
