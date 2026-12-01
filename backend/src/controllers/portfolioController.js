/**
 * Portfolio & Paper Trading Controller (`backend/src/controllers/portfolioController.js`)
 *
 * Purpose:
 *   Handles all server-side paper trading operations for authenticated users:
 *   - Reading portfolio state & computed P&L summary
 *   - Listing trade transaction history (with optional BUY/SELL and symbol filters)
 *   - Executing virtual BUY orders (validating cash balance & updating weighted-average cost)
 *   - Executing virtual SELL orders (validating owned shares & recording realized P&L)
 *   - Resetting the virtual portfolio back to ₹10,00,000 starting capital
 */

import { getOrCreateWorkspace, INITIAL_USER_CASH } from '../models/UserWorkspace.js';
import { getStockBySymbol, getStocksMap } from '../services/marketData.js';
import {
  ALLOWED_INTERVALS,
  getDeterministicCandlesForStock,
  getIstDateString,
  resolveNseSessionInfo,
} from '../services/intradayMarketService.js';

export const ALLOWED_TIMEFRAMES = ['1D', '1W', '1M', '3M', '1Y', 'ALL'];

function round2(num) {
  return Math.round(Number(num) * 100) / 100;
}

/**
 * Validates that an order quantity is a positive whole number within safe bounds.
 */
function validateQuantity(rawQty) {
  if (rawQty === undefined || rawQty === null || rawQty === '') {
    return { valid: false, qty: 0, error: 'Share quantity is required.' };
  }
  const num = Number(rawQty);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num <= 0) {
    return {
      valid: false,
      qty: 0,
      error: 'Quantity must be a positive whole number.',
    };
  }
  if (num > 1000000) {
    return {
      valid: false,
      qty: 0,
      error: 'Quantity exceeds the maximum single-order limit.',
    };
  }
  return { valid: true, qty: num };
}

/**
 * Prevents client-side price tampering while still supporting live quotes:
 * Accepts the frontend's live price ONLY if it is within ±15% of the server's
 * marketSnapshot.json reference price; otherwise uses the server reference price.
 */
function resolveExecutionPrice(stock, clientPrice) {
  const refPrice = typeof stock.price === 'number' && stock.price > 0 ? stock.price : null;
  const parsedClient = Number(clientPrice);

  if (
    refPrice &&
    Number.isFinite(parsedClient) &&
    parsedClient > 0 &&
    Math.abs(parsedClient - refPrice) / refPrice <= 0.15
  ) {
    return round2(parsedClient);
  }
  return refPrice ? round2(refPrice) : null;
}

/**
 * Calculates total portfolio value, invested amount, unrealized P&L, realized P&L,
 * total P&L, and Today's P&L (strictly separated from historical/overall returns).
 *
 * Formulas:
 *   - Session Start Baseline:
 *       Reconstructs beginning-of-session cash and holdings by reversing today's IST
 *       BUY/SELL transactions, valuing carry-over holdings at their previous close
 *       (session baseline price):
 *         sessionStartValue = startOfDayCash + Σ(startOfDayQty_i * prevClose_i)
 *   - Today's Portfolio P&L:
 *         todayPnl = totalPortfolioValue - sessionStartValue
 *         todayPnlPercent = (todayPnl / sessionStartValue) * 100
 *   - Overall / Total P&L:
 *         unrealizedPnl = holdingsValue - investedAmount
 *         totalPnl = unrealizedPnl + realizedPnl
 *         totalPnlPercent = (totalPnl / INITIAL_USER_CASH) * 100
 */
export function computePortfolioSummary(portfolio) {
  const stocksMap = getStocksMap();
  const holdings = Array.isArray(portfolio?.holdings) ? portfolio.holdings : [];
  const transactions = Array.isArray(portfolio?.transactions) ? portfolio.transactions : [];
  const cash = typeof portfolio?.cash === 'number' ? round2(portfolio.cash) : INITIAL_USER_CASH;

  const todayIst = getIstDateString(new Date());
  const todaysTransactions = transactions.filter((tx) => {
    if (!tx?.timestamp) return false;
    const d = new Date(tx.timestamp);
    return !Number.isNaN(d.getTime()) && getIstDateString(d) === todayIst;
  });

  // Track shares bought today per symbol so per-holding Today's P&L separates
  // carry-over shares (vs prevClose) from intraday buys (vs execution price).
  const boughtTodayBySymbol = new Map();
  for (const tx of todaysTransactions) {
    if (tx.type === 'BUY') {
      const prev = boughtTodayBySymbol.get(tx.symbol) || { qty: 0, total: 0 };
      prev.qty += Number(tx.qty) || 0;
      prev.total += Number(tx.total) || 0;
      boughtTodayBySymbol.set(tx.symbol, prev);
    }
  }

  let holdingsValue = 0;
  let investedAmount = 0;

  const enrichedHoldings = holdings.map((h) => {
    const stock = stocksMap[h.symbol];
    const currentPrice =
      stock && typeof stock.price === 'number' ? round2(stock.price) : round2(h.avgPrice);
    const prevClose =
      stock && typeof stock.prevClose === 'number' && stock.prevClose > 0
        ? round2(stock.prevClose)
        : stock && typeof stock.open === 'number' && stock.open > 0
          ? round2(stock.open)
          : currentPrice;
    const value = round2(h.qty * currentPrice);
    const cost = round2(h.qty * h.avgPrice);
    const unrealizedPnl = round2(value - cost);
    const unrealizedPnlPercent = cost > 0 ? round2((unrealizedPnl / cost) * 100) : 0;

    // Per-holding Today's P&L (separate from overall unrealized P&L)
    const boughtToday = boughtTodayBySymbol.get(h.symbol);
    const intradayQty = boughtToday ? Math.min(h.qty, boughtToday.qty) : 0;
    const intradayAvg =
      boughtToday && boughtToday.qty > 0 ? boughtToday.total / boughtToday.qty : currentPrice;
    const carryOverQty = Math.max(0, h.qty - intradayQty);

    const todayPnl = round2(
      carryOverQty * (currentPrice - prevClose) + intradayQty * (currentPrice - intradayAvg)
    );
    const todayBaseline = round2(carryOverQty * prevClose + intradayQty * intradayAvg);
    const todayPnlPercent = todayBaseline > 0 ? round2((todayPnl / todayBaseline) * 100) : 0;

    holdingsValue += value;
    investedAmount += cost;

    return {
      symbol: h.symbol,
      name: stock?.name || h.symbol,
      sector: stock?.sector || 'Other',
      qty: h.qty,
      avgPrice: round2(h.avgPrice),
      currentPrice,
      prevClose,
      cost,
      value,
      unrealizedPnl,
      unrealizedPnlPercent,
      todayPnl,
      todayPnlPercent,
    };
  });

  holdingsValue = round2(holdingsValue);
  investedAmount = round2(investedAmount);

  // Sum realized profit/loss from all past SELL transactions
  const realizedPnl = round2(
    transactions
      .filter((tx) => tx.type === 'SELL' && typeof tx.realizedPnl === 'number')
      .reduce((sum, tx) => sum + tx.realizedPnl, 0)
  );

  const unrealizedPnl = round2(holdingsValue - investedAmount);
  const unrealizedPnlPercent =
    investedAmount > 0 ? round2((unrealizedPnl / investedAmount) * 100) : 0;
  const totalPortfolioValue = round2(cash + holdingsValue);

  // Reconstruct beginning-of-session cash and holdings by reversing today's IST trades
  let startOfDayCash = cash;
  const startOfDayQtyMap = new Map(holdings.map((h) => [h.symbol, h.qty]));
  for (const tx of todaysTransactions) {
    const txTotal = Number(tx.total) || 0;
    const txQty = Number(tx.qty) || 0;
    if (tx.type === 'BUY') {
      startOfDayCash += txTotal;
      startOfDayQtyMap.set(tx.symbol, (startOfDayQtyMap.get(tx.symbol) || 0) - txQty);
    } else if (tx.type === 'SELL') {
      startOfDayCash -= txTotal;
      startOfDayQtyMap.set(tx.symbol, (startOfDayQtyMap.get(tx.symbol) || 0) + txQty);
    }
  }

  let startOfDayHoldingsValue = 0;
  for (const [sym, qty] of startOfDayQtyMap.entries()) {
    if (qty <= 0) continue;
    const stock = stocksMap[sym];
    const baselinePrice =
      stock && typeof stock.prevClose === 'number' && stock.prevClose > 0
        ? stock.prevClose
        : stock && typeof stock.open === 'number' && stock.open > 0
          ? stock.open
          : stock?.price ?? 0;
    startOfDayHoldingsValue += qty * baselinePrice;
  }

  const sessionStartValue = round2(Math.max(0, startOfDayCash) + startOfDayHoldingsValue);
  const todayPnl = round2(totalPortfolioValue - sessionStartValue);
  const todayPnlPercent =
    sessionStartValue > 0 ? round2((todayPnl / sessionStartValue) * 100) : 0;

  // Overall / Total P&L (Unrealized + Realized relative to initial virtual capital)
  const totalPnl = round2(unrealizedPnl + realizedPnl);
  const totalPnlPercent =
    INITIAL_USER_CASH > 0 ? round2((totalPnl / INITIAL_USER_CASH) * 100) : 0;

  return {
    cash,
    investedAmount,
    holdingsValue,
    totalPortfolioValue,
    sessionStartValue,
    todayPnl,
    todayPnlPercent,
    totalPnl,
    totalPnlPercent,
    unrealizedPnl,
    unrealizedPnlPercent,
    realizedPnl,
    holdings: enrichedHoldings,
    transactionsCount: transactions.length,
  };
}

/**
 * GET /api/portfolio
 * Returns the authenticated user's virtual cash, holdings, transactions, and P&L summary.
 */
export async function getPortfolio(req, res, next) {
  try {
    const workspace = await getOrCreateWorkspace(req.userId);
    const portfolio = workspace.toClientJSON().portfolio;
    return res.status(200).json({
      ok: true,
      portfolio,
      summary: computePortfolioSummary(portfolio),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/portfolio/transactions
 * Returns the user's trade history, optionally filtered by ?type=BUY|SELL and ?symbol=TCS.
 */
export async function getTransactions(req, res, next) {
  try {
    const workspace = await getOrCreateWorkspace(req.userId);
    let transactions = workspace.toClientJSON().portfolio.transactions || [];

    const typeFilter =
      typeof req.query?.type === 'string' ? req.query.type.trim().toUpperCase() : '';
    const symbolFilter =
      typeof req.query?.symbol === 'string' ? req.query.symbol.trim().toUpperCase() : '';

    if (typeFilter === 'BUY' || typeFilter === 'SELL') {
      transactions = transactions.filter((tx) => tx.type === typeFilter);
    }
    if (symbolFilter) {
      transactions = transactions.filter((tx) => tx.symbol === symbolFilter);
    }

    return res.status(200).json({
      ok: true,
      count: transactions.length,
      transactions,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/portfolio/buy
 * Executes a virtual BUY order:
 *   1. Validates stock symbol, quantity, and execution price.
 *   2. Checks that the user has enough virtual cash.
 *   3. Updates holdings using the weighted-average cost formula:
 *      newAvgPrice = (oldQty * oldAvgPrice + newQty * buyPrice) / (oldQty + newQty)
 *   4. Appends the transaction & equity snapshot and saves to MongoDB.
 */
export async function buyStock(req, res, next) {
  try {
    const rawSymbol =
      typeof req.body?.symbol === 'string' ? req.body.symbol.trim().toUpperCase() : '';
    if (!rawSymbol) {
      return res.status(400).json({ ok: false, error: 'Stock symbol is required.' });
    }

    const qtyCheck = validateQuantity(req.body?.quantity ?? req.body?.qty);
    if (!qtyCheck.valid) {
      return res.status(400).json({ ok: false, error: qtyCheck.error });
    }
    const qty = qtyCheck.qty;

    const stock = getStockBySymbol(rawSymbol);
    if (!stock) {
      return res.status(404).json({
        ok: false,
        error: `Stock symbol "${rawSymbol}" was not found in the supported NSE universe.`,
      });
    }

    const price = resolveExecutionPrice(stock, req.body?.price);
    if (!price || price <= 0) {
      return res.status(400).json({
        ok: false,
        error: `Current price for ${stock.symbol} is unavailable.`,
      });
    }

    const workspace = await getOrCreateWorkspace(req.userId);
    const currentCash = round2(workspace.portfolio?.cash ?? INITIAL_USER_CASH);
    const totalCost = round2(qty * price);

    if (totalCost > currentCash) {
      const deficit = round2(totalCost - currentCash);
      return res.status(400).json({
        ok: false,
        error: `Insufficient virtual balance. Order requires ₹${totalCost.toLocaleString('en-IN')}, available balance is ₹${currentCash.toLocaleString('en-IN')} (short by ₹${deficit.toLocaleString('en-IN')}).`,
      });
    }

    const holdings = (workspace.portfolio?.holdings || []).map((h) => ({
      symbol: h.symbol,
      qty: h.qty,
      avgPrice: h.avgPrice,
    }));

    const existingIdx = holdings.findIndex((h) => h.symbol === stock.symbol);
    if (existingIdx >= 0) {
      const existing = holdings[existingIdx];
      const newQty = existing.qty + qty;
      // Weighted-average purchase price across previous shares + newly bought shares
      const newAvgPrice = round2((existing.qty * existing.avgPrice + totalCost) / newQty);
      holdings[existingIdx] = {
        symbol: stock.symbol,
        qty: newQty,
        avgPrice: newAvgPrice,
      };
    } else {
      holdings.push({
        symbol: stock.symbol,
        qty,
        avgPrice: price,
      });
    }

    const newCash = round2(currentCash - totalCost);
    const timestamp = new Date().toISOString();
    const transaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp,
      type: 'BUY',
      symbol: stock.symbol,
      name: stock.name || stock.symbol,
      qty,
      price,
      total: totalCost,
    };

    const transactions = [transaction, ...(workspace.portfolio?.transactions || [])].slice(0, 200);

    // Record a new equity-curve snapshot for the portfolio performance chart
    const stocksMap = getStocksMap();
    const holdingsVal = holdings.reduce((sum, h) => {
      const ref = stocksMap[h.symbol];
      const markPrice = h.symbol === stock.symbol ? price : ref?.price ?? h.avgPrice;
      return sum + h.qty * markPrice;
    }, 0);
    const totalValue = round2(newCash + holdingsVal);

    const snapshots = [
      ...(workspace.portfolio?.snapshots || []),
      { timestamp, totalValue },
    ].slice(-60);

    workspace.portfolio = {
      cash: newCash,
      holdings,
      transactions,
      snapshots,
    };
    await workspace.save();

    const portfolio = workspace.toClientJSON().portfolio;
    return res.status(201).json({
      ok: true,
      message: `Bought ${qty} ${qty === 1 ? 'share' : 'shares'} of ${stock.symbol} at ₹${price.toLocaleString('en-IN')}.`,
      transaction,
      portfolio,
      summary: computePortfolioSummary(portfolio),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/portfolio/sell
 * Executes a virtual SELL order:
 *   1. Verifies the user owns enough shares of the requested symbol.
 *   2. Computes realized P&L = (sellPrice - avgPrice) * qty.
 *   3. Credits proceeds back to virtual cash and reduces/removes the holding.
 */
export async function sellStock(req, res, next) {
  try {
    const rawSymbol =
      typeof req.body?.symbol === 'string' ? req.body.symbol.trim().toUpperCase() : '';
    if (!rawSymbol) {
      return res.status(400).json({ ok: false, error: 'Stock symbol is required.' });
    }

    const qtyCheck = validateQuantity(req.body?.quantity ?? req.body?.qty);
    if (!qtyCheck.valid) {
      return res.status(400).json({ ok: false, error: qtyCheck.error });
    }
    const qty = qtyCheck.qty;

    const stock = getStockBySymbol(rawSymbol);
    if (!stock) {
      return res.status(404).json({
        ok: false,
        error: `Stock symbol "${rawSymbol}" was not found in the supported NSE universe.`,
      });
    }

    const price = resolveExecutionPrice(stock, req.body?.price);
    if (!price || price <= 0) {
      return res.status(400).json({
        ok: false,
        error: `Current price for ${stock.symbol} is unavailable.`,
      });
    }

    const workspace = await getOrCreateWorkspace(req.userId);
    const holdings = (workspace.portfolio?.holdings || []).map((h) => ({
      symbol: h.symbol,
      qty: h.qty,
      avgPrice: h.avgPrice,
    }));

    const holdingIdx = holdings.findIndex((h) => h.symbol === stock.symbol);
    if (holdingIdx === -1) {
      return res.status(400).json({
        ok: false,
        error: `You do not own any shares of ${stock.symbol}. Buy shares first before selling.`,
      });
    }

    const holding = holdings[holdingIdx];
    if (qty > holding.qty) {
      return res.status(400).json({
        ok: false,
        error: `Cannot sell ${qty} shares. You currently own ${holding.qty} ${holding.qty === 1 ? 'share' : 'shares'} of ${stock.symbol}.`,
      });
    }

    // Calculate sale proceeds and realized profit/loss against average purchase price
    const sellTotal = round2(qty * price);
    const costBasis = round2(qty * holding.avgPrice);
    const realizedPnl = round2(sellTotal - costBasis);
    const currentCash = round2(workspace.portfolio?.cash ?? INITIAL_USER_CASH);
    const newCash = round2(currentCash + sellTotal);

    if (qty === holding.qty) {
      holdings.splice(holdingIdx, 1);
    } else {
      holdings[holdingIdx] = {
        ...holding,
        qty: holding.qty - qty,
      };
    }

    const timestamp = new Date().toISOString();
    const transaction = {
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp,
      type: 'SELL',
      symbol: stock.symbol,
      name: stock.name || stock.symbol,
      qty,
      price,
      total: sellTotal,
      realizedPnl,
    };

    const transactions = [transaction, ...(workspace.portfolio?.transactions || [])].slice(0, 200);

    const stocksMap = getStocksMap();
    const holdingsVal = holdings.reduce((sum, h) => {
      const ref = stocksMap[h.symbol];
      const markPrice = h.symbol === stock.symbol ? price : ref?.price ?? h.avgPrice;
      return sum + h.qty * markPrice;
    }, 0);
    const totalValue = round2(newCash + holdingsVal);

    const snapshots = [
      ...(workspace.portfolio?.snapshots || []),
      { timestamp, totalValue },
    ].slice(-60);

    workspace.portfolio = {
      cash: newCash,
      holdings,
      transactions,
      snapshots,
    };
    await workspace.save();

    const portfolio = workspace.toClientJSON().portfolio;
    return res.status(201).json({
      ok: true,
      message: `Sold ${qty} ${qty === 1 ? 'share' : 'shares'} of ${stock.symbol} at ₹${price.toLocaleString('en-IN')}.`,
      transaction,
      portfolio,
      summary: computePortfolioSummary(portfolio),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/portfolio/reset
 * Resets the user's virtual paper-trading account back to ₹10,00,000 cash and 0 holdings.
 */
export async function resetPortfolio(req, res, next) {
  try {
    const workspace = await getOrCreateWorkspace(req.userId);
    const timestamp = new Date().toISOString();

    workspace.portfolio = {
      cash: INITIAL_USER_CASH,
      holdings: [],
      transactions: [],
      snapshots: [{ timestamp, totalValue: INITIAL_USER_CASH }],
    };
    await workspace.save();

    const portfolio = workspace.toClientJSON().portfolio;
    return res.status(200).json({
      ok: true,
      message: 'Virtual portfolio reset to ₹10,00,000.',
      portfolio,
      summary: computePortfolioSummary(portfolio),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Computes day-wise (1W, 1M, 3M, 1Y, ALL) or intraday (1D) portfolio performance series.
 */
export function buildPortfolioPerformanceSeries(portfolio, timeframe = '1D', interval = '5m') {
  const stocksMap = getStocksMap();
  const holdings = Array.isArray(portfolio?.holdings) ? portfolio.holdings : [];
  const cash = typeof portfolio?.cash === 'number' ? round2(portfolio.cash) : INITIAL_USER_CASH;
  const summary = computePortfolioSummary(portfolio);
  const sessionInfo = resolveNseSessionInfo(new Date());

  // 1D: Intraday portfolio valuation across 09:15–15:30 IST
  if (timeframe === '1D') {
    const referenceStock = Object.values(stocksMap)[0];
    const baseSeries = referenceStock
      ? getDeterministicCandlesForStock(referenceStock, interval, sessionInfo.sessionDate).candles
      : [];

    const candleBySymbol = new Map();
    for (const h of holdings) {
      const stock = stocksMap[h.symbol];
      if (stock) {
        candleBySymbol.set(
          h.symbol,
          getDeterministicCandlesForStock(stock, interval, sessionInfo.sessionDate).candles
        );
      }
    }

    const rawPoints = baseSeries.map((refCandle, idx) => {
      let holdingsVal = 0;
      for (const h of holdings) {
        const series = candleBySymbol.get(h.symbol);
        const px = series?.[idx]?.close ?? stocksMap[h.symbol]?.price ?? h.avgPrice;
        holdingsVal += h.qty * px;
      }
      const portfolioValue = round2(cash + holdingsVal);
      return {
        timestamp: refCandle.timestamp,
        timeIst: refCandle.timeIst,
        label: refCandle.timeIst,
        cash,
        holdingsValue: round2(holdingsVal),
        portfolioValue,
      };
    });

    const baselineValue =
      rawPoints.length > 0 ? rawPoints[0].portfolioValue : summary.sessionStartValue;

    const points = rawPoints.map((pt, idx) => {
      const prevVal = idx > 0 ? rawPoints[idx - 1].portfolioValue : baselineValue;
      const stepReturn = round2(pt.portfolioValue - prevVal);
      const stepReturnPercent = prevVal > 0 ? round2((stepReturn / prevVal) * 100) : 0;
      const dayPnl = round2(pt.portfolioValue - baselineValue);
      const dayPnlPercent = baselineValue > 0 ? round2((dayPnl / baselineValue) * 100) : 0;
      return {
        ...pt,
        stepReturn,
        stepReturnPercent,
        dayPnl,
        dayPnlPercent,
      };
    });

    const latestValue =
      points.length > 0 ? points[points.length - 1].portfolioValue : summary.totalPortfolioValue;
    const periodReturn = round2(latestValue - baselineValue);
    const periodReturnPercent =
      baselineValue > 0 ? round2((periodReturn / baselineValue) * 100) : 0;

    return {
      timeframe,
      interval,
      timezone: sessionInfo.timezone,
      sessionDate: sessionInfo.sessionDate,
      sessionWindow: sessionInfo.sessionWindow,
      isTradingDay: sessionInfo.isTradingDay,
      isMarketOpen: sessionInfo.isMarketOpen,
      holidayReason: sessionInfo.holidayReason,
      dataMode: 'SIMULATED',
      dataSourceLabel: 'SIMULATED · Intraday Session Valuation',
      baselineValue,
      currentValue: latestValue,
      periodReturn,
      periodReturnPercent,
      summary,
      points,
    };
  }

  // Multi-day (1W, 1M, 3M, 1Y, ALL): Day-wise portfolio performance using real NSE daily closes
  const timeframeDaysMap = {
    '1W': 7,
    '1M': 22,
    '3M': 66,
    '1Y': 252,
    ALL: 9999,
  };
  const limitDays = timeframeDaysMap[timeframe] || 22;

  // Gather union of available trading dates from marketSnapshot.json
  const dateSet = new Set();
  for (const stock of Object.values(stocksMap)) {
    if (Array.isArray(stock.history)) {
      for (const bar of stock.history) {
        if (bar?.date) dateSet.add(bar.date);
      }
    }
  }
  const allDates = Array.from(dateSet).sort();
  const selectedDates = allDates.slice(-limitDays);

  // Build quick lookup: symbol -> Map(date -> close)
  const historyMapBySymbol = new Map();
  for (const h of holdings) {
    const stock = stocksMap[h.symbol];
    const map = new Map();
    if (stock && Array.isArray(stock.history)) {
      for (const bar of stock.history) {
        if (bar?.date && typeof bar.close === 'number') {
          map.set(bar.date, bar.close);
        }
      }
    }
    historyMapBySymbol.set(h.symbol, map);
  }

  const lastKnownPrice = new Map();
  const points = [];

  for (let i = 0; i < selectedDates.length; i += 1) {
    const dateStr = selectedDates[i];
    let holdingsVal = 0;

    for (const h of holdings) {
      const symMap = historyMapBySymbol.get(h.symbol);
      const closePx = symMap?.get(dateStr);
      if (typeof closePx === 'number') {
        lastKnownPrice.set(h.symbol, closePx);
      }
      const markPx =
        lastKnownPrice.get(h.symbol) ?? stocksMap[h.symbol]?.price ?? h.avgPrice;
      holdingsVal += h.qty * markPx;
    }

    const portfolioValue = round2(cash + holdingsVal);
    const prevValue = i > 0 ? points[i - 1].portfolioValue : portfolioValue;
    const dailyReturn = round2(portfolioValue - prevValue);
    const dailyReturnPercent = prevValue > 0 ? round2((dailyReturn / prevValue) * 100) : 0;

    const dObj = new Date(`${dateStr}T00:00:00Z`);
    const label = Number.isNaN(dObj.getTime())
      ? dateStr
      : dObj.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          timeZone: 'UTC',
        });

    points.push({
      date: dateStr,
      label,
      cash,
      holdingsValue: round2(holdingsVal),
      portfolioValue,
      dailyReturn,
      dailyReturnPercent,
    });
  }

  const baselineValue =
    points.length > 0 ? points[0].portfolioValue : summary.totalPortfolioValue;
  const currentValue =
    points.length > 0 ? points[points.length - 1].portfolioValue : summary.totalPortfolioValue;

  const enrichedPoints = points.map((pt) => {
    const cumulativeReturn = round2(pt.portfolioValue - baselineValue);
    const cumulativeReturnPercent =
      baselineValue > 0 ? round2((cumulativeReturn / baselineValue) * 100) : 0;
    return {
      ...pt,
      cumulativeReturn,
      cumulativeReturnPercent,
    };
  });

  const periodReturn = round2(currentValue - baselineValue);
  const periodReturnPercent =
    baselineValue > 0 ? round2((periodReturn / baselineValue) * 100) : 0;

  return {
    timeframe,
    interval: '1d',
    timezone: sessionInfo.timezone,
    sessionDate: sessionInfo.sessionDate,
    sessionWindow: sessionInfo.sessionWindow,
    isTradingDay: sessionInfo.isTradingDay,
    isMarketOpen: sessionInfo.isMarketOpen,
    holidayReason: sessionInfo.holidayReason,
    dataMode: 'HISTORICAL',
    dataSourceLabel: 'HISTORICAL · NSE Daily Closes (Yahoo Finance Snapshot)',
    baselineValue,
    currentValue,
    periodReturn,
    periodReturnPercent,
    summary,
    points: enrichedPoints,
  };
}

/**
 * GET /api/portfolio/performance?timeframe=1D|1W|1M|3M|1Y|ALL&interval=1m|5m|15m
 * Returns intraday (1D) or daily day-wise (1W–ALL) portfolio performance series.
 */
export async function getPortfolioPerformance(req, res, next) {
  try {
    const rawTimeframe =
      typeof req.query?.timeframe === 'string' ? req.query.timeframe.trim().toUpperCase() : '1D';
    const rawInterval =
      typeof req.query?.interval === 'string' ? req.query.interval.trim().toLowerCase() : '5m';

    if (!ALLOWED_TIMEFRAMES.includes(rawTimeframe)) {
      return res.status(400).json({
        ok: false,
        error: `Invalid timeframe "${rawTimeframe}". Allowed: ${ALLOWED_TIMEFRAMES.join(', ')}.`,
      });
    }

    if (rawTimeframe === '1D' && !ALLOWED_INTERVALS.includes(rawInterval)) {
      return res.status(400).json({
        ok: false,
        error: `Invalid interval "${rawInterval}". Allowed: ${ALLOWED_INTERVALS.join(', ')}.`,
      });
    }

    const workspace = await getOrCreateWorkspace(req.userId);
    const portfolio = workspace.toClientJSON().portfolio;
    const performance = buildPortfolioPerformanceSeries(portfolio, rawTimeframe, rawInterval);

    return res.status(200).json({
      ok: true,
      ...performance,
    });
  } catch (err) {
    return next(err);
  }
}
