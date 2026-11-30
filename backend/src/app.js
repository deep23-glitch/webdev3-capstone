import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const createApp = () => {
  const app = express();

  // Behind a reverse proxy (Vite dev proxy, Render, Railway, Nginx) so that
  // rate limiting sees the real client IP instead of the proxy's.
  app.set('trust proxy', 1);

  app.use(
    helmet({
      // The frontend loads uploaded avatars from this origin.
      crossOriginResourcePolicy: false,
    }),
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin/server-to-server requests carry no Origin header.
        if (!origin) return callback(null, true);
        if (env.clientOrigins.includes('*') || env.clientOrigins.includes(origin)) return callback(null, true);
        // Hosted preview/sandbox domains vary per session, so allow them in dev.
        if (!env.isProd && /\.(e2b\.app|onrender\.com|vercel\.app|netlify\.app)$/.test(new URL(origin).hostname)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan(env.isProd ? 'combined' : 'dev'));

  // Uploaded avatars are served statically.
  app.use('/uploads', express.static(path.resolve(__dirname, '../uploads'), { maxAge: '1d' }));

  app.get('/api/health', (_req, res) =>
    res.json({
      success: true,
      message: 'MediSlot API is running',
      data: { env: env.nodeEnv, uptimeSeconds: Math.round(process.uptime()), timestamp: new Date().toISOString() },
    }),
  );

  app.use('/api', apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
