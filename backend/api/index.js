/**
 * Vercel Serverless Entry Point (`backend/api/index.js`)
 *
 * Purpose:
 *   Re-exports the Vercel serverless handler from `backend/src/server.js`.
 *   `backend/vercel.json` rewrites all incoming requests to `/api/index`, keeping
 *   a single source of truth for DB connection, CORS, and Express app caching.
 */

import vercelHandler from '../src/server.js';

export default vercelHandler;
