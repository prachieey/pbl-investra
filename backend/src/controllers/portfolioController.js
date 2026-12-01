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
 * Calculates total portfolio value, invested amount, unrealized P&L, and realized P&L
 * by valuing each holding against the latest price in marketSnapshot.json.
 */
export function computePortfolioSummary(portfolio) {
  const stocksMap = getStocksMap();
  const holdings = Array.isArray(portfolio?.holdings) ? portfolio.holdings : [];
  const transactions = Array.isArray(portfolio?.transactions) ? portfolio.transactions : [];
  const cash = typeof portfolio?.cash === 'number' ? round2(portfolio.cash) : INITIAL_USER_CASH;

  let holdingsValue = 0;
  let investedAmount = 0;

  const enrichedHoldings = holdings.map((h) => {
    const stock = stocksMap[h.symbol];
    const currentPrice =
      stock && typeof stock.price === 'number' ? round2(stock.price) : round2(h.avgPrice);
    const value = round2(h.qty * currentPrice);
    const cost = round2(h.qty * h.avgPrice);
    const unrealizedPnl = round2(value - cost);
    const unrealizedPnlPercent = cost > 0 ? round2((unrealizedPnl / cost) * 100) : 0;

    holdingsValue += value;
    investedAmount += cost;

    return {
      symbol: h.symbol,
      name: stock?.name || h.symbol,
      sector: stock?.sector || 'Other',
      qty: h.qty,
      avgPrice: round2(h.avgPrice),
      currentPrice,
      cost,
      value,
      unrealizedPnl,
      unrealizedPnlPercent,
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

  return {
    cash,
    investedAmount,
    holdingsValue,
    totalPortfolioValue,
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
