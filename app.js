import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attachUser, required } from './middleware/auth.js';
import { errorHandler } from './utils.js';
import auth, { meRouter } from './routes/auth.js';
import ref from './routes/ref.js';
import products from './routes/products.js';
import orders from './routes/orders.js';
import { favorites, reports, notifications, preferences, external } from './routes/misc.js';
import { admin, moderation } from './routes/admin.js';

export function createApp() {
  const app = express();
  const origins = process.env.CORS_ORIGINS?.split(',').map((s) => s.trim());
  app.use(cors({ origin: origins?.includes('*') || !origins ? true : origins }));
  app.use(express.json({ limit: '1mb' }));
  app.use(attachUser);

  app.get('/api/health', (_q, res) => res.json({ ok: true }));
  app.use('/api/auth', auth);
  app.use('/api/me', meRouter);
  app.use('/api/ref', ref);
  app.use('/api/products', products);
  app.use('/api/orders', orders);
  app.use('/api/favorites', favorites);
  app.use('/api/reports', reports);
  app.use('/api/notifications', notifications);
  app.use('/api/preferences', preferences);
  app.use('/api/external', external);
  app.use('/api/admin', required, admin);        // ADMIN only (checked inside the router)
  app.use('/api/moderation', required, moderation);
  app.use('/api', (_q, res) => res.status(404).json({ message: 'المسار غير موجود' }));

  // Optional: serve the built React app (copy client/dist to server/public)
  const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
  if (fs.existsSync(pub)) {
    app.use(express.static(pub));
    app.get('*', (_q, res) => res.sendFile(path.join(pub, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}
