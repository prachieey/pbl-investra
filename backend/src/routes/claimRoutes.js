/**
 * Claim Analyzer Routes (`backend/src/routes/claimRoutes.js`)
 *
 * Mounted at: `/api/claims` in `backend/src/server.js`
 * Public endpoint for deterministic finfluencer claim scanning.
 */

import express from 'express';
import { analyzeClaim } from '../controllers/claimController.js';

const router = express.Router();

router.post('/analyze', analyzeClaim);

export default router;
