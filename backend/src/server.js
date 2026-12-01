/**
 * Express Server Entry Point (`backend/src/server.js`)
 *
 * Purpose:
 *   Configures and starts the INVESTRA AI backend API server.
 *   - Loads environment variables from `backend/.env`
 *   - Adds security headers, CORS (for local dev + Vercel frontend), cookie parsing, and JSON body parsing
 *   - Mounts all API route modules (`/api/auth`, `/api/workspace`, `/api/portfolio`, `/api/watchlist`, `/api/journal`, `/api/claims`)
 *   - Supports BOTH local development (`node src/server.js`) and Vercel serverless deployment (`export default vercelHandler`)
 */

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { connectDatabase, disconnectDatabase, getDbStatus } from './config/db.js';
import { swaggerSpec } from './config/swagger.js';
import { getJwtSecret } from './middleware/auth.js';
import authRoutes from './routes/authRoutes.js';
import workspaceRoutes from './routes/workspaceRoutes.js';
import portfolioRoutes from './routes/portfolioRoutes.js';
import watchlistRoutes from './routes/watchlistRoutes.js';
import journalRoutes from './routes/journalRoutes.js';
import claimRoutes from './routes/claimRoutes.js';
import marketRoutes from './routes/marketRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const PORT = Number(process.env.PORT) || 5001;

const allowedOrigins = new Set(
  (
    process.env.CLIENT_ORIGINS ||
    'http://localhost:5173,http://localhost:5174,http://localhost:5175,http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5175,https://pbl-investra.vercel.app'
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

const VERCEL_PREVIEW_ORIGIN_REGEX = /^https:\/\/pbl-investra(-[a-z0-9-]+)?\.vercel\.app$/i;

const SELF_ORIGINS = new Set([
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  'https://pbl-investra-api.vercel.app',
]);

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (allowedOrigins.has(origin)) return true;
  if (SELF_ORIGINS.has(origin)) return true;
  if (VERCEL_PREVIEW_ORIGIN_REGEX.test(origin)) return true;
  return false;
}

export function createApp() {
  // Fail fast if JWT_SECRET is missing or weak
  getJwtSecret();

  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin / proxied requests (no Origin header), configured origins, and Investra Vercel previews
        if (isOriginAllowed(origin)) {
          return callback(null, true);
        }
        const corsErr = new Error('Origin not allowed by CORS');
        corsErr.status = 403;
        return callback(corsErr);
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '512kb' }));

  app.get('/', (_req, res) => {
    res.status(200).json({
      ok: true,
      service: 'investra-backend',
      frontend: 'https://pbl-investra.vercel.app',
      health: '/api/health',
      docs: '/api-docs',
      db: getDbStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api-docs.json', (_req, res) => {
    res.status(200).json(swaggerSpec);
  });

  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: 'INVESTRA AI — API Docs',
    })
  );

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      ok: true,
      service: 'investra-backend',
      db: getDbStatus(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/workspace', workspaceRoutes);
  app.use('/api/portfolio', portfolioRoutes);
  app.use('/api/watchlist', watchlistRoutes);
  app.use('/api/journal', journalRoutes);
  app.use('/api/claims', claimRoutes);
  app.use('/api/market', marketRoutes);

  // 404 for unknown API endpoints
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'API endpoint not found.' });
  });

  // Central error handler (never leaks stack traces or secrets)
  app.use((err, _req, res, _next) => {
    console.error('[Investra API Error]:', err?.message || err);
    const status = err?.status && Number.isInteger(err.status) ? err.status : 500;
    res.status(status).json({
      ok: false,
      error: status === 500 ? 'Internal server error.' : err.message,
    });
  });

  return app;
}

async function start() {
  try {
    getJwtSecret();
    await connectDatabase();
    const app = createApp();
    const server = app.listen(PORT, '127.0.0.1', () => {
      console.log(`[Investra API] Listening on http://127.0.0.1:${PORT}`);
    });

    const shutdown = async () => {
      server.close();
      await disconnectDatabase();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[Investra API] Startup failed:', err?.message || err);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start();
}

let cachedApp = null;

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function vercelHandler(req, res) {
  const pathOnly = (req.url || '/').split('?')[0];
  // Health, root status, and stateless rule-based claim analysis do not require MongoDB
  const isDbOptionalRoute =
    pathOnly === '/' ||
    pathOnly === '/api/health' ||
    pathOnly.startsWith('/api-docs') ||
    pathOnly.startsWith('/api/claims') ||
    pathOnly.startsWith('/api/market');

  try {
    await connectDatabase();
  } catch (err) {
    if (!isDbOptionalRoute) {
      console.error('[Investra Vercel API] Database connection failed:', err?.message || err);
      return sendJson(res, 503, {
        ok: false,
        error:
          'Database is not connected. Configure MONGODB_URI in Vercel Project Environment Variables and redeploy.',
      });
    }
  }

  try {
    if (!cachedApp) {
      cachedApp = createApp();
    }
    return cachedApp(req, res);
  } catch (err) {
    console.error('[Investra Vercel API] App initialization failed:', err?.message || err);
    return sendJson(res, 500, {
      ok: false,
      error: 'Backend configuration error. Check server environment variables.',
    });
  }
}
