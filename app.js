import express from 'express';
import cors from 'cors';
import { createApiRouter } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

/** Builds the Express app from a container. No DB connection here, so tests can build it with fakes. */
export function createApp(container) {
  const env = container.resolve('env');
  const app = express();
  const origins = env.CORS_ORIGINS?.split(',').map((s) => s.trim());
  app.use(cors({ origin: !origins || origins.includes('*') ? true : origins }));
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', createApiRouter(container));
  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}
