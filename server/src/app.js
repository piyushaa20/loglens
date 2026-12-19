import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import ingestRoutes from './routes/ingestRoutes.js';
import issueRoutes from './routes/issueRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import alertRoutes from './routes/alertRoutes.js';
import streamRoutes from './routes/streamRoutes.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientOrigin.split(',').map((o) => o.trim()),
      credentials: false,
    })
  );
  app.use(express.json({ limit: '256kb' }));

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'loglens-api',
      version: '2.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/ingest', ingestRoutes);
  app.use('/api/stream', streamRoutes);

  app.use('/api/projects', apiLimiter, projectRoutes);
  app.use('/api/issues', apiLimiter, issueRoutes);
  app.use('/api/stats', apiLimiter, statsRoutes);
  app.use('/api/alerts', apiLimiter, alertRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
