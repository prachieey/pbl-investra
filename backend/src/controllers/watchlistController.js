/**
 * Watchlist Controller (`backend/src/controllers/watchlistController.js`)
 *
 * Purpose:
 *   Manages an authenticated user's personal starred stock watchlist in MongoDB
 *   (stored inside their UserWorkspace document, capped at 50 symbols).
 */

import { getOrCreateWorkspace } from '../models/UserWorkspace.js';
import { getStockBySymbol } from '../services/marketData.js';

/**
 * GET /api/watchlist
 * Returns the logged-in user's list of starred NSE symbols.
 */
export async function getWatchlist(req, res, next) {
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
}

/**
 * POST /api/watchlist
 * Validates that the symbol exists in our NSE dataset and adds it to the user's watchlist.
 */
export async function addToWatchlist(req, res, next) {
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
}

/**
 * DELETE /api/watchlist/:symbol
 * Removes a stock symbol from the logged-in user's watchlist.
 */
export async function removeFromWatchlist(req, res, next) {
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
}
