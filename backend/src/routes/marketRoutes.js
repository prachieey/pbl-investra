/**
 * Market Data Routes (`backend/src/routes/marketRoutes.js`)
 *
 * Mounted at: `/api/market` in `backend/src/server.js`
 * Public read-only endpoints for CURRENT TRADING DAY NSE intraday OHLCV candlestick data
 * (09:15–15:30 IST) with dynamic market-data delay calculation.
 */

import express from 'express';
import { getIntradayCandles } from '../services/intradayMarketService.js';

const router = express.Router();
const ALLOWED_MODES = ['live', 'simulated'];

/**
 * GET /api/market/intraday/:symbol?interval=1m|5m|15m&mode=live|simulated&refresh=1
 * Returns NSE intraday OHLCV candles and dynamic Market Data Delay metadata.
 * Defaults to `mode=live` (strictly current trading day; never fakes previous-day or simulated data).
 */
router.get('/intraday/:symbol', async (req, res, next) => {
  try {
    const { symbol } = req.params;
    const interval = typeof req.query?.interval === 'string' ? req.query.interval : '5m';
    const mode = typeof req.query?.mode === 'string' ? req.query.mode.trim().toLowerCase() : 'live';
    const refresh = req.query?.refresh === '1' || req.query?.refresh === 'true';

    if (!ALLOWED_MODES.includes(mode)) {
      return res.status(400).json({
        ok: false,
        error: `Invalid mode "${mode}". Allowed values: ${ALLOWED_MODES.join(', ')}.`,
      });
    }

    const result = await getIntradayCandles(symbol, interval, { mode, refresh });
    if (!result.ok) {
      return res.status(result.status || 400).json({
        ok: false,
        error: result.error || 'Failed to load intraday candles.',
      });
    }

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

export default router;
