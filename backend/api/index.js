import { connectDatabase } from '../src/config/db.js';
import { createApp } from '../src/server.js';

let appInstance = null;

function getApp() {
  if (!appInstance) {
    appInstance = createApp();
  }
  return appInstance;
}

export default async function handler(req, res) {
  const isHealthCheck = req.url === '/api/health' || req.url?.startsWith('/api/health?');

  try {
    await connectDatabase();
  } catch (err) {
    if (!isHealthCheck) {
      console.error('[Investra Vercel API] Database connection failed:', err?.message || err);
      return res.status(503).json({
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
    return res.status(500).json({
      ok: false,
      error: 'Backend configuration error. Check server environment variables.',
    });
  }
}
