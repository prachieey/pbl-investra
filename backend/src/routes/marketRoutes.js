/**
 * Market Data Routes (`backend/src/routes/marketRoutes.js`)
 *
 * Mounted at: `/api/market` in `backend/src/server.js`
 * Public read-only endpoints for NSE intraday OHLCV candlestick data (09:15–15:30 IST).
 */

import express from 'express';
import { getIntradayCandles } from '../services/intradayMarketService.js';

const router = express.Router();

/**
 * GET /api/market/intraday/:symbol?interval=1m|5m|15m
 * Returns NSE intraday OHLCV candles for the requested stock symbol and interval.
 */
router.get('/intraday/:symbol', async (req, res, next) => {
  try {
    const { symbol } = req.params;
    const interval = typeof req.query?.interval === 'string' ? req.query.interval : '5m';

    const result = await getIntradayCandles(symbol, interval);
    if (!result.ok) {
      return res.status(result.status || 400).json({
        ok: false,
        error: result.error || 'Failed to load intraday candles.',
      });
    }

    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

export default router;
