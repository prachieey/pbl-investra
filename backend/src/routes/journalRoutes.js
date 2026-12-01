import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getOrCreateWorkspace } from '../models/UserWorkspace.js';

const router = express.Router();

// All trade journal routes require authentication
router.use(requireAuth);

const ALLOWED_SENTIMENTS = new Set(['Bullish', 'Neutral', 'Bearish']);
const ALLOWED_TRADE_TYPES = new Set(['BUY', 'SELL', 'OBSERVATION']);

/**
 * GET /api/journal
 * Lists authenticated user's trade journal entries (optional ?symbol=TCS).
 */
router.get('/', async (req, res, next) => {
  try {
    const workspace = await getOrCreateWorkspace(req.userId);
    let entries = workspace.toClientJSON().tradeJournal || [];

    const symbolFilter =
      typeof req.query?.symbol === 'string' ? req.query.symbol.trim().toUpperCase() : '';
    if (symbolFilter) {
      entries = entries.filter((item) => item.symbol === symbolFilter);
    }

    return res.status(200).json({
      ok: true,
      count: entries.length,
      entries,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/journal
 * Creates a new trade rationale / journal note for the authenticated user.
 */
router.post('/', async (req, res, next) => {
  try {
    const rawNotes =
      typeof req.body?.notes === 'string'
        ? req.body.notes.trim()
        : typeof req.body?.rationale === 'string'
        ? req.body.rationale.trim()
        : '';

    if (!rawNotes) {
      return res.status(400).json({
        ok: false,
        error: 'Trade rationale or journal note is required.',
      });
    }

    if (rawNotes.length > 600) {
      return res.status(400).json({
        ok: false,
        error: 'Journal note must be 600 characters or fewer.',
      });
    }

    const rawSymbol =
      typeof req.body?.symbol === 'string' && req.body.symbol.trim()
        ? req.body.symbol.trim().toUpperCase().slice(0, 20)
        : 'GENERAL';

    const sentiment = ALLOWED_SENTIMENTS.has(req.body?.sentiment)
      ? req.body.sentiment
      : 'Neutral';

    const rawTradeType =
      typeof req.body?.tradeType === 'string'
        ? req.body.tradeType.trim().toUpperCase()
        : 'OBSERVATION';
    const tradeType = ALLOWED_TRADE_TYPES.has(rawTradeType) ? rawTradeType : 'OBSERVATION';

    const entry = {
      id: `jrnl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      symbol: rawSymbol,
      sentiment,
      tradeType,
      notes: rawNotes,
    };

    const workspace = await getOrCreateWorkspace(req.userId);
    const current = Array.isArray(workspace.tradeJournal) ? workspace.tradeJournal : [];
    workspace.tradeJournal = [entry, ...current].slice(0, 200);
    await workspace.save();

    return res.status(201).json({
      ok: true,
      message: 'Journal entry saved.',
      entry,
      entries: workspace.toClientJSON().tradeJournal,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/journal/:id
 * Deletes a trade journal entry owned by the authenticated user.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) {
      return res.status(400).json({ ok: false, error: 'Journal entry id is required.' });
    }

    const workspace = await getOrCreateWorkspace(req.userId);
    const current = Array.isArray(workspace.tradeJournal) ? workspace.tradeJournal : [];
    const exists = current.some((item) => item.id === id);

    if (!exists) {
      return res.status(404).json({
        ok: false,
        error: 'Journal entry not found.',
      });
    }

    workspace.tradeJournal = current.filter((item) => item.id !== id);
    await workspace.save();

    return res.status(200).json({
      ok: true,
      message: 'Journal entry deleted.',
      id,
      entries: workspace.toClientJSON().tradeJournal,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
