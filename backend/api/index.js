/**
 * Vercel Serverless Entry Point (`backend/api/index.js`)
 *
 * Purpose:
 *   Wraps the Express app (`backend/src/server.js`) as a Vercel serverless function.
 *   `backend/vercel.json` rewrites all incoming requests to `/api/index`, which ensures
 *   MongoDB is connected and forwards the request to the cached Express app instance.
 */

import { connectDatabase } from '../src/config/db.js';
import { createApp } from '../src/server.js';

let appInstance = null;

function getApp() {
  if (!appInstance) {
    appInstance = createApp();
  }
  return appInstance;
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  const pathOnly = (req.url || '/').split('?')[0];
  const isPublicStatusRoute = pathOnly === '/' || pathOnly === '/api/health';

  try {
    await connectDatabase();
  } catch (err) {
    if (!isPublicStatusRoute) {
      console.error('[Investra Vercel API] Database connection failed:', err?.message || err);
      return sendJson(res, 503, {
        ok: false,
        error:
          'Database is not connected. Configure MONGODB_URI in Vercel Project Environment Variables and redeploy.',
      });
    }
  }

  try {
    const app = getApp();
    return app(req, res);
  } catch (err) {
    console.error('[Investra Vercel API] App initialization failed:', err?.message || err);
    return sendJson(res, 500, {
      ok: false,
      error: 'Backend configuration error. Check server environment variables.',
    });
  }
}
