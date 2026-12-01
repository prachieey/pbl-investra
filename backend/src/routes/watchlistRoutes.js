import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getOrCreateWorkspace } from '../models/UserWorkspace.js';
import { getStockBySymbol } from '../services/marketData.js';

const router = express.Router();

// All watchlist routes require authentication
router.use(requireAuth);

/**
 * GET /api/watchlist
 * Returns the authenticated user's saved watchlist symbols.
 */
router.get('/', async (req, res, next) => {
  try {
    const workspace = await getOrCreateWorkspace(req.userId);
    const watchlist = workspace.toClientJSON().watchlist;
    return res.status(200).json({
      ok: true,
      count: watchlist.length,
      watchlist,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/watchlist
 * Adds a stock symbol to the authenticated user's watchlist.
 */
router.post('/', async (req, res, next) => {
  try {
    const rawSymbol =
      typeof req.body?.symbol === 'string' ? req.body.symbol.trim().toUpperCase() : '';
    if (!rawSymbol) {
      return res.status(400).json({ ok: false, error: 'Stock symbol is required.' });
    }

    const stock = getStockBySymbol(rawSymbol);
    if (!stock) {
      return res.status(404).json({
        ok: false,
        error: `Stock symbol "${rawSymbol}" was not found in the supported NSE universe.`,
      });
    }

    const workspace = await getOrCreateWorkspace(req.userId);
    const current = Array.isArray(workspace.watchlist) ? workspace.watchlist : [];

    if (!current.includes(stock.symbol)) {
      if (current.length >= 50) {
        return res.status(400).json({
          ok: false,
          error: 'Watchlist limit of 50 stocks reached.',
        });
      }
      workspace.watchlist = [...current, stock.symbol];
      await workspace.save();
    }

    return res.status(201).json({
      ok: true,
      message: `${stock.symbol} added to watchlist.`,
      symbol: stock.symbol,
      watchlist: workspace.watchlist,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/watchlist/:symbol
 * Removes a stock symbol from the authenticated user's watchlist.
 */
router.delete('/:symbol', async (req, res, next) => {
  try {
    const symbol = String(req.params.symbol || '').trim().toUpperCase();
    if (!symbol) {
      return res.status(400).json({ ok: false, error: 'Stock symbol is required.' });
    }

    const workspace = await getOrCreateWorkspace(req.userId);
    const current = Array.isArray(workspace.watchlist) ? workspace.watchlist : [];
    const nextList = current.filter((s) => s !== symbol);

    workspace.watchlist = nextList;
    await workspace.save();

    return res.status(200).json({
      ok: true,
      message: `${symbol} removed from watchlist.`,
      symbol,
      watchlist: workspace.watchlist,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
