/**
 * Workspace Sync Routes (`backend/src/routes/workspaceRoutes.js`)
 *
 * Mounted at: `/api/workspace` in `backend/src/server.js`
 * Every route here is protected by `requireAuth` so users only read/write their own data.
 */

import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getWorkspace,
  updatePortfolio,
  updateWatchlist,
  updateCompare,
  updateFinfluencers,
  updateJournal,
} from '../controllers/workspaceController.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', getWorkspace);
router.put('/portfolio', updatePortfolio);
router.put('/watchlist', updateWatchlist);
router.put('/compare', updateCompare);
router.put('/finfluencers', updateFinfluencers);
router.put('/journal', updateJournal);

export default router;
