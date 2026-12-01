/**
 * Watchlist Routes (`backend/src/routes/watchlistRoutes.js`)
 *
 * Mounted at: `/api/watchlist` in `backend/src/server.js`
 * Every route here is protected by `requireAuth`.
 */

import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist,
} from '../controllers/watchlistController.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', getWatchlist);
router.post('/', addToWatchlist);
router.delete('/:symbol', removeFromWatchlist);

export default router;
