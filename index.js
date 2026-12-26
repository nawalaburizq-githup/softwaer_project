import { Router } from 'express';
import { createAuthenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { createAuthRoutes } from './auth.routes.js';
import { createProductRoutes } from './product.routes.js';

/** Builds the /api router. Every route module receives its dependencies from the container. */
export function createApiRouter(container) {
  const api = Router();
  const authenticate = createAuthenticate({ tokenService: container.resolve('tokenService') });

  api.get('/health', asyncHandler(async (_req, res) => {
    try { await container.resolve('db').query('SELECT 1'); res.json({ ok: true }); }
    catch { res.status(503).json({ ok: false }); }
  }));

  api.use('/auth', createAuthRoutes({ authService: container.resolve('authService'), authenticate }));
  api.use('/products', createProductRoutes({ productService: container.resolve('productService'), authenticate, authorize }));
  // next modules: orders, favorites, notifications, preferences, reports, admin ...
  return api;
}
