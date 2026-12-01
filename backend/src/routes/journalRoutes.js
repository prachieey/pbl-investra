/**
 * Trade Journal Routes (`backend/src/routes/journalRoutes.js`)
 *
 * Mounted at: `/api/journal` in `backend/src/server.js`
 * Every route here is protected by `requireAuth`.
 */

import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getJournalEntries,
  createJournalEntry,
  deleteJournalEntry,
} from '../controllers/journalController.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', getJournalEntries);
router.post('/', createJournalEntry);
router.delete('/:id', deleteJournalEntry);

export default router;
