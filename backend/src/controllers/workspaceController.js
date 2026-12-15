/**
 * Workspace Sync Controller (`backend/src/controllers/workspaceController.js`)
 *
 * Purpose:
 *   Provides full-slice sync endpoints (`/api/workspace/*`) so the frontend's
 *   Workspace Manager can persist an authenticated user's isolated state
 *   (portfolio, watchlist, compare symbols, finfluencer directory/calls, journal)
 *   directly to their MongoDB UserWorkspace document.
 */

import { getOrCreateWorkspace, INITIAL_USER_CASH } from '../models/UserWorkspace.js';

/**
 * GET /api/workspace
 * Fetches the authenticated user's complete workspace document from MongoDB.
 */
export async function getWorkspace(req, res, next) {
  try {
    const workspace = await getOrCreateWorkspace(req.userId);
    return res.status(200).json({
      ok: true,
      workspace: workspace.toClientJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/workspace/portfolio
 * Sanitizes and saves the authenticated user's paper-trading portfolio state.
 */
export async function updatePortfolio(req, res, next) {
  try {
    const incoming = req.body?.portfolio;
    if (!incoming || typeof incoming !== 'object' || typeof incoming.cash !== 'number') {
      return res.status(400).json({
        ok: false,
        error: 'Valid portfolio payload is required.',
      });
    }

    if (!Number.isFinite(incoming.cash) || incoming.cash < 0) {
      return res.status(400).json({
        ok: false,
        error: 'Portfolio cash must be a non-negative finite number.',
      });
    }

    const holdings = Array.isArray(incoming.holdings)
      ? incoming.holdings
          .filter(
            (h) =>
              h &&
              typeof h.symbol === 'string' &&
              Number.isInteger(Number(h.qty)) &&
              Number(h.qty) > 0 &&
              Number.isFinite(Number(h.avgPrice)) &&
              Number(h.avgPrice) >= 0
          )
          .map((h) => ({
            symbol: h.symbol.trim().toUpperCase(),
            qty: Number(h.qty),
            avgPrice: Math.round(Number(h.avgPrice) * 100) / 100,
          }))
      : [];

    const transactions = Array.isArray(incoming.transactions)
      ? incoming.transactions.slice(0, 200).map((tx) => ({
          id: String(tx.id || `tx_${Date.now()}`),
          timestamp: String(tx.timestamp || new Date().toISOString()),
          type: tx.type === 'SELL' ? 'SELL' : 'BUY',
          symbol: String(tx.symbol || '').trim().toUpperCase(),
          name: String(tx.name || ''),
          qty: Math.max(1, Math.round(Number(tx.qty) || 1)),
          price: Math.max(0, Number(tx.price) || 0),
          total: Math.max(0, Number(tx.total) || 0),
          ...(typeof tx.realizedPnl === 'number' && Number.isFinite(tx.realizedPnl)
            ? { realizedPnl: tx.realizedPnl }
            : {}),
        }))
      : [];

    const snapshots = Array.isArray(incoming.snapshots)
      ? incoming.snapshots
          .filter((s) => s && typeof s.totalValue === 'number' && Number.isFinite(s.totalValue))
          .slice(-60)
          .map((s) => ({
            timestamp: String(s.timestamp || new Date().toISOString()),
            totalValue: Math.round(s.totalValue * 100) / 100,
          }))
      : [{ timestamp: new Date().toISOString(), totalValue: INITIAL_USER_CASH }];

    const workspace = await getOrCreateWorkspace(req.userId);
    const existingOrders = Array.isArray(workspace.portfolio?.orders)
      ? workspace.portfolio.orders
      : [];
    workspace.portfolio = {
      cash: Math.round(incoming.cash * 100) / 100,
      holdings,
      transactions,
      orders: Array.isArray(incoming.orders) ? incoming.orders.slice(0, 300) : existingOrders,
      snapshots,
    };
    await workspace.save();

    return res.status(200).json({
      ok: true,
      portfolio: workspace.toClientJSON().portfolio,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/workspace/watchlist
 * Replaces the authenticated user's watchlist array (deduplicated, uppercase, max 50).
 */
export async function updateWatchlist(req, res, next) {
  try {
    const raw = req.body?.watchlist;
    if (!Array.isArray(raw)) {
      return res.status(400).json({ ok: false, error: 'watchlist must be an array.' });
    }

    const sanitized = Array.from(
      new Set(
        raw
          .filter((item) => typeof item === 'string' && item.trim())
          .map((item) => item.trim().toUpperCase())
          .slice(0, 50)
      )
    );

    const workspace = await getOrCreateWorkspace(req.userId);
    workspace.watchlist = sanitized;
    await workspace.save();

    return res.status(200).json({
      ok: true,
      watchlist: workspace.watchlist,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/workspace/compare
 * Persists up to 3 stock symbols selected on the Compare page.
 */
export async function updateCompare(req, res, next) {
  try {
    const raw = req.body?.compareSymbols;
    if (!Array.isArray(raw)) {
      return res.status(400).json({ ok: false, error: 'compareSymbols must be an array.' });
    }

    const sanitized = Array.from(
      new Set(
        raw
          .filter((item) => typeof item === 'string' && item.trim())
          .map((item) => item.trim().toUpperCase())
          .slice(0, 3)
      )
    );

    const workspace = await getOrCreateWorkspace(req.userId);
    workspace.compareSymbols = sanitized;
    await workspace.save();

    return res.status(200).json({
      ok: true,
      compareSymbols: workspace.compareSymbols,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/workspace/finfluencers
 * Persists the user's manually entered finfluencer directory profiles and tracked calls.
 */
export async function updateFinfluencers(req, res, next) {
  try {
    const workspace = await getOrCreateWorkspace(req.userId);

    if (Array.isArray(req.body?.finfluencerProfiles)) {
      workspace.finfluencerProfiles = req.body.finfluencerProfiles.slice(0, 200);
      workspace.markModified('finfluencerProfiles');
    }

    if (Array.isArray(req.body?.finfluencerCalls)) {
      workspace.finfluencerCalls = req.body.finfluencerCalls.slice(0, 500);
      workspace.markModified('finfluencerCalls');
    }

    await workspace.save();

    return res.status(200).json({
      ok: true,
      finfluencerProfiles: workspace.finfluencerProfiles,
      finfluencerCalls: workspace.finfluencerCalls,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/workspace/journal
 * Persists the authenticated user's Trade Journal entries array in MongoDB.
 */
export async function updateJournal(req, res, next) {
  try {
    const raw = req.body?.tradeJournal;
    if (!Array.isArray(raw)) {
      return res.status(400).json({ ok: false, error: 'tradeJournal must be an array.' });
    }

    const allowedSentiments = new Set(['Bullish', 'Neutral', 'Bearish']);
    const sanitized = raw
      .filter((item) => item && typeof item.notes === 'string' && item.notes.trim())
      .slice(0, 200)
      .map((item) => ({
        id: String(item.id || `jrnl_${Date.now()}`),
        timestamp: String(item.timestamp || new Date().toISOString()),
        symbol: String(item.symbol || 'GENERAL').trim().toUpperCase().slice(0, 20),
        sentiment: allowedSentiments.has(item.sentiment) ? item.sentiment : 'Neutral',
        notes: item.notes.trim().slice(0, 600),
      }));

    const workspace = await getOrCreateWorkspace(req.userId);
    workspace.tradeJournal = sanitized;
    await workspace.save();

    return res.status(200).json({
      ok: true,
      tradeJournal: workspace.tradeJournal,
    });
  } catch (err) {
    return next(err);
  }
}
