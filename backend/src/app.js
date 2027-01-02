import { pool, tx } from './db.js';
import { buildContainer } from './container/buildContainer.js';

import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAuthenticate, required } from './middleware/auth.js';
import { errorHandler } from './utils.js';
import { createSupportRoutes } from './routes/support.js';
import { createAuthRoutes } from './routes/auth.js';
import { createAuthExtraRoutes } from './routes/authExtra.js';
import { createReferenceRoutes } from './routes/ref.js';
import { createProductRoutes } from './routes/products.js';
import { createOrderRoutes } from './routes/orders.js';
import { createAccountRoutes } from './routes/misc.js';
import { createAdminRoutes } from './routes/admin.js';

export function createApp({ ready = true, container = buildContainer({ env: process.env, db: pool, transaction: tx }) } = {}) {
  const app = express();
  const origins = process.env.CORS_ORIGINS?.split(',').map((s) => s.trim());
  app.use(cors({ origin: origins?.includes('*') || !origins ? true : origins }));
  app.use(express.json({ limit: '1mb' }));

  const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist/browser');
  app.use(express.static(frontend));
  app.get('/api/health', (_q, res) => res.status(ready ? 200 : 503).json({ ok: ready }));
  if (!ready) {
    app.use('/api', (_q, res) => res.status(503).json({ message: 'API configuration incomplete' }));
    app.use(errorHandler);
    return app;
  }
  const { auth, me } = createAuthRoutes(container.resolve('authService'));
  const notices = container.resolve('notificationService');
  const products = createProductRoutes(container.resolve('productService'), container.resolve('logActivity'), notices);
  const ref = createReferenceRoutes(container.resolve('referenceService'));
  const support = createSupportRoutes(container.resolve('supportService'));
  const orders = createOrderRoutes(container.resolve('orderService'));
  const { admin, moderation, reports } = createAdminRoutes(container.resolve('adminService'), container.resolve('reportService'));
  const { favorites, notifications, preferences, external } = createAccountRoutes(
    container.resolve('accountService'), notices, container.resolve('lookupIsbn'));
  app.use('/api', createAuthenticate(container.resolve('tokenService'), container.resolve('userRepository')));
  app.use('/api/support', support);
  app.use('/api/auth', auth);
  app.use('/api/auth', createAuthExtraRoutes(container));
  app.use('/api/me', me);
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

  app.use(errorHandler);
  return app;
}
