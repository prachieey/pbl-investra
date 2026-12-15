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

import crypto from 'node:crypto';
import { getOrCreateWorkspace, INITIAL_USER_CASH } from '../models/UserWorkspace.js';
import { getStockBySymbol, getStocksMap } from '../services/marketData.js';
import {
  ALLOWED_INTERVALS,
  formatIstDateTime,
  getAuthoritativeStockPrice,
  getDeterministicCandlesForStock,
  getIstDateString,
  resolveNseSessionInfo,
} from '../services/intradayMarketService.js';

export const ALLOWED_TIMEFRAMES = ['1D', '1W', '1M', '3M', '1Y', 'ALL'];
export const ALLOWED_ORDER_TYPES = ['MARKET', 'LIMIT'];
export const ALLOWED_ORDER_STATUSES = ['FILLED', 'PENDING', 'CANCELLED', 'REJECTED'];

// Per-user async mutex to prevent concurrent race conditions & double-deductions on rapid clicks
const userPortfolioLocks = new Map();
function withUserPortfolioLock(userId, task) {
  const key = String(userId);
  const previous = userPortfolioLocks.get(key) || Promise.resolve();
  const next = previous.catch(() => {}).then(task);
  const cleanup = next.finally(() => {
    if (userPortfolioLocks.get(key) === cleanup) {
      userPortfolioLocks.delete(key);
    }
  });
  userPortfolioLocks.set(key, cleanup);
  return next;
}

/**
 * Generates a unique, human-readable Order ID (e.g. ORD-20261202-A7F3C2).
 */
function generateOrderId() {
  const datePart = getIstDateString(new Date()).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ORD-${datePart}-${randPart}`;
}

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
 * Validates orderType ('MARKET' | 'LIMIT') and limitPrice (required when LIMIT).
 */
function validateOrderParams(rawOrderType, rawLimitPrice) {
  const orderType =
    typeof rawOrderType === 'string' && rawOrderType.trim()
      ? rawOrderType.trim().toUpperCase()
      : 'MARKET';

  if (!ALLOWED_ORDER_TYPES.includes(orderType)) {
    return {
      valid: false,
      error: `Invalid order type "${rawOrderType}". Supported types: MARKET, LIMIT.`,
    };
  }

  if (orderType === 'LIMIT') {
    if (rawLimitPrice === undefined || rawLimitPrice === null || rawLimitPrice === '') {
      return { valid: false, error: 'Limit price is required for a LIMIT order.' };
    }
    const parsedLimit = Number(rawLimitPrice);
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) {
      return { valid: false, error: 'Limit price must be a positive number.' };
    }
    if (parsedLimit > 10000000) {
      return { valid: false, error: 'Limit price exceeds maximum allowed value.' };
    }
    return { valid: true, orderType, limitPrice: round2(parsedLimit) };
  }

  return { valid: true, orderType: 'MARKET', limitPrice: null };
}

/**
 * Resolves the authoritative server-side market execution price.
 * In production, NEVER trusts any client-supplied price — always uses live Yahoo Finance
 * (falling back to marketSnapshot.json if unavailable).
 * Under NODE_ENV === 'test', allows test-controlled prices within ±15% of snapshot reference
 * so deterministic unit tests can verify weighted-average cost & realized P&L math.
 */
async function resolveServerMarketPrice(stock, testClientPrice) {
  if (process.env.NODE_ENV === 'test') {
    const refPrice = typeof stock.price === 'number' && stock.price > 0 ? stock.price : null;
    const parsedClient = Number(testClientPrice);
    if (
      refPrice &&
      Number.isFinite(parsedClient) &&
      parsedClient > 0 &&
      Math.abs(parsedClient - refPrice) / refPrice <= 0.15
    ) {
      return {
        price: round2(parsedClient),
        priceSource: 'Test Market Reference',
        dataType: 'HISTORICAL',
      };
    }
    return {
      price: refPrice ? round2(refPrice) : null,
      priceSource: 'NSE Snapshot (marketSnapshot.json)',
      dataType: 'HISTORICAL',
    };
  }

  return getAuthoritativeStockPrice(stock);
}

/**
 * Computes reserved virtual cash locked by open PENDING BUY limit orders
 * and reserved share quantities locked by open PENDING SELL limit orders.
 */
function computePendingReservations(orders) {
  const list = Array.isArray(orders) ? orders : [];
  let reservedCash = 0;
  const reservedSellQtyBySymbol = new Map();

  for (const ord of list) {
    if (!ord || ord.status !== 'PENDING') continue;
    if (ord.side === 'BUY') {
      reservedCash += Number(ord.totalAmount) || 0;
    } else if (ord.side === 'SELL') {
      const sym = String(ord.symbol || '').toUpperCase();
      reservedSellQtyBySymbol.set(sym, (reservedSellQtyBySymbol.get(sym) || 0) + (Number(ord.qty) || 0));
    }
  }

  return {
    reservedCash: round2(reservedCash),
    reservedSellQtyBySymbol,
  };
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

  const orders = Array.isArray(portfolio?.orders) ? portfolio.orders : [];
  const { reservedCash } = computePendingReservations(orders);
  const availableCash = round2(Math.max(0, cash - reservedCash));
  const pendingOrdersCount = orders.filter((o) => o?.status === 'PENDING').length;

  return {
    cash,
    reservedCash,
    availableCash,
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
    ordersCount: orders.length,
    pendingOrdersCount,
  };
}

/**
 * Evaluates any PENDING LIMIT orders against the latest authoritative server market price.
 * - BUY LIMIT fills only when marketPrice <= limitPrice and sufficient cash exists.
 * - SELL LIMIT fills only when marketPrice >= limitPrice and sufficient shares exist.
 * Never falsely fills orders whose limit price condition is not met.
 */
async function evaluatePendingOrders(workspace) {
  const orders = Array.isArray(workspace.portfolio?.orders)
    ? workspace.portfolio.orders.map((o) => (typeof o.toObject === 'function' ? o.toObject() : { ...o }))
    : [];
  const pendingIndices = [];
  for (let i = orders.length - 1; i >= 0; i -= 1) {
    if (orders[i]?.status === 'PENDING') pendingIndices.push(i);
  }
  if (pendingIndices.length === 0) return false;

  let cash = round2(workspace.portfolio?.cash ?? INITIAL_USER_CASH);
  const holdings = (workspace.portfolio?.holdings || []).map((h) => ({
    symbol: h.symbol,
    qty: h.qty,
    avgPrice: h.avgPrice,
  }));
  const transactions = [...(workspace.portfolio?.transactions || [])];
  const snapshots = [...(workspace.portfolio?.snapshots || [])];
  const stocksMap = getStocksMap();
  let modified = false;

  for (const idx of pendingIndices) {
    const ord = orders[idx];
    const stock = getStockBySymbol(ord.symbol);
    if (!stock) continue;

    const priceInfo = await resolveServerMarketPrice(stock);
    const marketPrice = priceInfo.price;
    if (!marketPrice || marketPrice <= 0) continue;

    if (ord.side === 'BUY' && typeof ord.limitPrice === 'number' && marketPrice <= ord.limitPrice) {
      const execPrice = marketPrice;
      const totalCost = round2(ord.qty * execPrice);
      if (totalCost > cash) continue;

      cash = round2(cash - totalCost);
      const existingIdx = holdings.findIndex((h) => h.symbol === stock.symbol);
      if (existingIdx >= 0) {
        const existing = holdings[existingIdx];
        const newQty = existing.qty + ord.qty;
        const newAvgPrice = round2((existing.qty * existing.avgPrice + totalCost) / newQty);
        holdings[existingIdx] = { symbol: stock.symbol, qty: newQty, avgPrice: newAvgPrice };
      } else {
        holdings.push({ symbol: stock.symbol, qty: ord.qty, avgPrice: execPrice });
      }

      const nowIso = new Date().toISOString();
      const nowIst = formatIstDateTime(nowIso);
      orders[idx] = {
        ...ord,
        status: 'FILLED',
        executionPrice: execPrice,
        orderPrice: execPrice,
        totalAmount: totalCost,
        statusReason: `Limit buy filled at ₹${execPrice.toLocaleString('en-IN')} (limit ≤ ₹${ord.limitPrice.toLocaleString('en-IN')})`,
        priceSource: priceInfo.priceSource,
        dataType: priceInfo.dataType,
        executedAt: nowIso,
        executedAtIst: nowIst,
      };
      transactions.unshift({
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        orderId: ord.orderId,
        orderType: 'LIMIT',
        timestamp: nowIso,
        type: 'BUY',
        symbol: stock.symbol,
        name: stock.name || stock.symbol,
        qty: ord.qty,
        price: execPrice,
        total: totalCost,
      });

      const holdingsVal = holdings.reduce((sum, h) => {
        const ref = stocksMap[h.symbol];
        return sum + h.qty * (h.symbol === stock.symbol ? execPrice : ref?.price ?? h.avgPrice);
      }, 0);
      snapshots.push({ timestamp: nowIso, totalValue: round2(cash + holdingsVal) });
      modified = true;
    } else if (
      ord.side === 'SELL' &&
      typeof ord.limitPrice === 'number' &&
      marketPrice >= ord.limitPrice
    ) {
      const holdingIdx = holdings.findIndex((h) => h.symbol === stock.symbol);
      if (holdingIdx === -1 || holdings[holdingIdx].qty < ord.qty) continue;

      const holding = holdings[holdingIdx];
      const execPrice = marketPrice;
      const sellTotal = round2(ord.qty * execPrice);
      const costBasis = round2(ord.qty * holding.avgPrice);
      const realizedPnl = round2(sellTotal - costBasis);
      cash = round2(cash + sellTotal);

      if (ord.qty === holding.qty) {
        holdings.splice(holdingIdx, 1);
      } else {
        holdings[holdingIdx] = { ...holding, qty: holding.qty - ord.qty };
      }

      const nowIso = new Date().toISOString();
      const nowIst = formatIstDateTime(nowIso);
      orders[idx] = {
        ...ord,
        status: 'FILLED',
        executionPrice: execPrice,
        orderPrice: execPrice,
        totalAmount: sellTotal,
        realizedPnl,
        statusReason: `Limit sell filled at ₹${execPrice.toLocaleString('en-IN')} (limit ≥ ₹${ord.limitPrice.toLocaleString('en-IN')})`,
        priceSource: priceInfo.priceSource,
        dataType: priceInfo.dataType,
        executedAt: nowIso,
        executedAtIst: nowIst,
      };
      transactions.unshift({
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        orderId: ord.orderId,
        orderType: 'LIMIT',
        timestamp: nowIso,
        type: 'SELL',
        symbol: stock.symbol,
        name: stock.name || stock.symbol,
        qty: ord.qty,
        price: execPrice,
        total: sellTotal,
        realizedPnl,
      });

      const holdingsVal = holdings.reduce((sum, h) => {
        const ref = stocksMap[h.symbol];
        return sum + h.qty * (h.symbol === stock.symbol ? execPrice : ref?.price ?? h.avgPrice);
      }, 0);
      snapshots.push({ timestamp: nowIso, totalValue: round2(cash + holdingsVal) });
      modified = true;
    }
  }

  if (modified) {
    workspace.portfolio = {
      cash,
      holdings,
      transactions: transactions.slice(0, 200),
      orders: orders.slice(0, 300),
      snapshots: snapshots.slice(-60),
    };
    await workspace.save();
  }

  return modified;
}

/**
 * GET /api/portfolio
 * Returns the authenticated user's virtual cash, holdings, transactions, orders, and P&L summary.
 */
export async function getPortfolio(req, res, next) {
  try {
    const workspace = await getOrCreateWorkspace(req.userId);
    await evaluatePendingOrders(workspace);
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
 * GET /api/portfolio/orders
 * Returns the user's Order History with optional filters:
 *   ?side=BUY|SELL & ?status=FILLED|PENDING|CANCELLED|REJECTED & ?symbol=RELIANCE
 */
export async function getOrders(req, res, next) {
  try {
    const workspace = await getOrCreateWorkspace(req.userId);
    await evaluatePendingOrders(workspace);
    let orders = workspace.toClientJSON().portfolio.orders || [];

    const sideFilter =
      typeof req.query?.side === 'string' ? req.query.side.trim().toUpperCase() : '';
    const statusFilter =
      typeof req.query?.status === 'string' ? req.query.status.trim().toUpperCase() : '';
    const symbolFilter =
      typeof req.query?.symbol === 'string' ? req.query.symbol.trim().toUpperCase() : '';

    if (sideFilter === 'BUY' || sideFilter === 'SELL') {
      orders = orders.filter((o) => o.side === sideFilter);
    }
    if (ALLOWED_ORDER_STATUSES.includes(statusFilter)) {
      orders = orders.filter((o) => o.status === statusFilter);
    }
    if (symbolFilter) {
      orders = orders.filter((o) => o.symbol === symbolFilter);
    }

    return res.status(200).json({
      ok: true,
      count: orders.length,
      orders,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/portfolio/orders/:orderId/cancel
 * Cancels a PENDING limit order securely for the authenticated owner.
 */
export async function cancelOrder(req, res, next) {
  try {
    return await withUserPortfolioLock(req.userId, async () => {
      const orderId = typeof req.params?.orderId === 'string' ? req.params.orderId.trim() : '';
      if (!orderId) {
        return res.status(400).json({ ok: false, error: 'Order ID is required.' });
      }

      const workspace = await getOrCreateWorkspace(req.userId);
      const orders = (workspace.portfolio?.orders || []).map((o) =>
        typeof o.toObject === 'function' ? o.toObject() : { ...o }
      );
      const idx = orders.findIndex((o) => o.orderId === orderId);

      if (idx === -1) {
        return res.status(404).json({ ok: false, error: `Order "${orderId}" was not found.` });
      }

      const target = orders[idx];
      if (target.status !== 'PENDING') {
        return res.status(400).json({
          ok: false,
          error: `Only PENDING orders can be cancelled. Current status: ${target.status}.`,
        });
      }

      const nowIso = new Date().toISOString();
      orders[idx] = {
        ...target,
        status: 'CANCELLED',
        statusReason: 'Cancelled by user',
        cancelledAt: nowIso,
      };

      workspace.portfolio = {
        cash: round2(workspace.portfolio?.cash ?? INITIAL_USER_CASH),
        holdings: workspace.portfolio?.holdings || [],
        transactions: workspace.portfolio?.transactions || [],
        orders,
        snapshots: workspace.portfolio?.snapshots || [],
      };
      await workspace.save();

      const portfolio = workspace.toClientJSON().portfolio;
      return res.status(200).json({
        ok: true,
        message: `Order ${orderId} cancelled.`,
        order: orders[idx],
        portfolio,
        summary: computePortfolioSummary(portfolio),
      });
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
 * Places a MARKET or LIMIT BUY order with server-side authoritative pricing,
 * idempotency (`clientRequestId`), atomic per-user locking, and unique `orderId`:
 *   - MARKET: executes immediately at latest server market price -> FILLED
 *   - LIMIT: executes immediately if marketPrice <= limitPrice -> FILLED;
 *            otherwise queued honestly as PENDING (cash reserved, not deducted until filled)
 */
export async function buyStock(req, res, next) {
  try {
    return await withUserPortfolioLock(req.userId, async () => {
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

      const orderParamCheck = validateOrderParams(req.body?.orderType, req.body?.limitPrice);
      if (!orderParamCheck.valid) {
        return res.status(400).json({ ok: false, error: orderParamCheck.error });
      }
      const { orderType, limitPrice } = orderParamCheck;

      const stock = getStockBySymbol(rawSymbol);
      if (!stock) {
        return res.status(404).json({
          ok: false,
          error: `Stock symbol "${rawSymbol}" was not found in the supported NSE universe.`,
        });
      }

      const clientRequestId =
        typeof req.body?.clientRequestId === 'string' && req.body.clientRequestId.trim()
          ? req.body.clientRequestId.trim().slice(0, 80)
          : null;

      const workspace = await getOrCreateWorkspace(req.userId);
      const existingOrders = (workspace.portfolio?.orders || []).map((o) =>
        typeof o.toObject === 'function' ? o.toObject() : { ...o }
      );

      // Idempotency guard: prevent duplicate order execution on double-click / network retry
      if (clientRequestId) {
        const duplicateOrder = existingOrders.find((o) => o.clientRequestId === clientRequestId);
        if (duplicateOrder) {
          const portfolio = workspace.toClientJSON().portfolio;
          return res.status(200).json({
            ok: true,
            duplicate: true,
            message: `Order ${duplicateOrder.orderId} was already processed.`,
            order: duplicateOrder,
            portfolio,
            summary: computePortfolioSummary(portfolio),
          });
        }
      }

      const priceInfo = await resolveServerMarketPrice(stock, req.body?.price);
      const marketPrice = priceInfo.price;
      if (!marketPrice || marketPrice <= 0) {
        return res.status(400).json({
          ok: false,
          error: `Current price for ${stock.symbol} is unavailable.`,
        });
      }

      const currentCash = round2(workspace.portfolio?.cash ?? INITIAL_USER_CASH);
      const { reservedCash } = computePendingReservations(existingOrders);
      const availableCash = round2(Math.max(0, currentCash - reservedCash));

      // Determine whether this order fills immediately or stays PENDING
      const shouldFillImmediately =
        orderType === 'MARKET' || (orderType === 'LIMIT' && marketPrice <= limitPrice);
      const orderPrice = shouldFillImmediately ? marketPrice : limitPrice;
      const requiredAmount = round2(qty * orderPrice);

      if (requiredAmount > availableCash) {
        const deficit = round2(requiredAmount - availableCash);
        return res.status(400).json({
          ok: false,
          error: `Insufficient virtual balance. Order requires ₹${requiredAmount.toLocaleString(
            'en-IN'
          )}, available balance is ₹${availableCash.toLocaleString(
            'en-IN'
          )} (short by ₹${deficit.toLocaleString('en-IN')}).`,
        });
      }

      const nowIso = new Date().toISOString();
      const nowIst = formatIstDateTime(nowIso);
      const orderId = generateOrderId();

      // LIMIT BUY where marketPrice > limitPrice -> PENDING (honest: do NOT pretend executed)
      if (!shouldFillImmediately) {
        const pendingOrder = {
          orderId,
          clientRequestId,
          side: 'BUY',
          orderType: 'LIMIT',
          symbol: stock.symbol,
          name: stock.name || stock.symbol,
          qty,
          limitPrice,
          executionPrice: null,
          orderPrice: limitPrice,
          totalAmount: requiredAmount,
          charges: 0,
          status: 'PENDING',
          statusReason: `Waiting for market price (₹${marketPrice.toLocaleString(
            'en-IN'
          )}) to reach ≤ ₹${limitPrice.toLocaleString('en-IN')}`,
          realizedPnl: null,
          priceSource: priceInfo.priceSource,
          dataType: priceInfo.dataType,
          createdAt: nowIso,
          createdAtIst: nowIst,
          executedAt: null,
          executedAtIst: null,
          cancelledAt: null,
        };

        workspace.portfolio = {
          cash: currentCash,
          holdings: workspace.portfolio?.holdings || [],
          transactions: workspace.portfolio?.transactions || [],
          orders: [pendingOrder, ...existingOrders].slice(0, 300),
          snapshots: workspace.portfolio?.snapshots || [],
        };
        await workspace.save();

        const portfolio = workspace.toClientJSON().portfolio;
        return res.status(201).json({
          ok: true,
          message: `Limit BUY order ${orderId} placed for ${qty} ${stock.symbol} at ₹${limitPrice.toLocaleString(
            'en-IN'
          )} (Status: PENDING).`,
          order: pendingOrder,
          transaction: null,
          portfolio,
          summary: computePortfolioSummary(portfolio),
        });
      }

      // Immediate execution (MARKET or marketable LIMIT BUY)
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
        const newAvgPrice = round2((existing.qty * existing.avgPrice + requiredAmount) / newQty);
        holdings[existingIdx] = {
          symbol: stock.symbol,
          qty: newQty,
          avgPrice: newAvgPrice,
        };
      } else {
        holdings.push({
          symbol: stock.symbol,
          qty,
          avgPrice: marketPrice,
        });
      }

      const newCash = round2(currentCash - requiredAmount);
      const transaction = {
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        orderId,
        orderType,
        timestamp: nowIso,
        type: 'BUY',
        symbol: stock.symbol,
        name: stock.name || stock.symbol,
        qty,
        price: marketPrice,
        total: requiredAmount,
      };

      const filledOrder = {
        orderId,
        clientRequestId,
        side: 'BUY',
        orderType,
        symbol: stock.symbol,
        name: stock.name || stock.symbol,
        qty,
        limitPrice,
        executionPrice: marketPrice,
        orderPrice: marketPrice,
        totalAmount: requiredAmount,
        charges: 0,
        status: 'FILLED',
        statusReason:
          orderType === 'LIMIT'
            ? `Limit buy filled immediately at ₹${marketPrice.toLocaleString('en-IN')}`
            : `Market buy executed at ₹${marketPrice.toLocaleString('en-IN')}`,
        realizedPnl: null,
        priceSource: priceInfo.priceSource,
        dataType: priceInfo.dataType,
        createdAt: nowIso,
        createdAtIst: nowIst,
        executedAt: nowIso,
        executedAtIst: nowIst,
        cancelledAt: null,
      };

      const transactions = [transaction, ...(workspace.portfolio?.transactions || [])].slice(0, 200);
      const orders = [filledOrder, ...existingOrders].slice(0, 300);

      const stocksMap = getStocksMap();
      const holdingsVal = holdings.reduce((sum, h) => {
        const ref = stocksMap[h.symbol];
        const markPrice = h.symbol === stock.symbol ? marketPrice : ref?.price ?? h.avgPrice;
        return sum + h.qty * markPrice;
      }, 0);
      const totalValue = round2(newCash + holdingsVal);

      const snapshots = [
        ...(workspace.portfolio?.snapshots || []),
        { timestamp: nowIso, totalValue },
      ].slice(-60);

      workspace.portfolio = {
        cash: newCash,
        holdings,
        transactions,
        orders,
        snapshots,
      };
      await workspace.save();

      const portfolio = workspace.toClientJSON().portfolio;
      return res.status(201).json({
        ok: true,
        message: `Bought ${qty} ${qty === 1 ? 'share' : 'shares'} of ${
          stock.symbol
        } at ₹${marketPrice.toLocaleString('en-IN')} (${orderId}).`,
        order: filledOrder,
        transaction,
        portfolio,
        summary: computePortfolioSummary(portfolio),
      });
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/portfolio/sell
 * Places a MARKET or LIMIT SELL order with strict ownership validation,
 * idempotency (`clientRequestId`), atomic per-user locking, and realized P&L calculation:
 *   - Realized P&L = (executionPrice - avgBuyPrice) * qty
 *   - Partial sell preserves remaining holding's avgBuyPrice
 *   - LIMIT SELL with marketPrice < limitPrice is saved as PENDING (honest)
 */
export async function sellStock(req, res, next) {
  try {
    return await withUserPortfolioLock(req.userId, async () => {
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

      const orderParamCheck = validateOrderParams(req.body?.orderType, req.body?.limitPrice);
      if (!orderParamCheck.valid) {
        return res.status(400).json({ ok: false, error: orderParamCheck.error });
      }
      const { orderType, limitPrice } = orderParamCheck;

      const stock = getStockBySymbol(rawSymbol);
      if (!stock) {
        return res.status(404).json({
          ok: false,
          error: `Stock symbol "${rawSymbol}" was not found in the supported NSE universe.`,
        });
      }

      const clientRequestId =
        typeof req.body?.clientRequestId === 'string' && req.body.clientRequestId.trim()
          ? req.body.clientRequestId.trim().slice(0, 80)
          : null;

      const workspace = await getOrCreateWorkspace(req.userId);
      const existingOrders = (workspace.portfolio?.orders || []).map((o) =>
        typeof o.toObject === 'function' ? o.toObject() : { ...o }
      );

      // Idempotency guard
      if (clientRequestId) {
        const duplicateOrder = existingOrders.find((o) => o.clientRequestId === clientRequestId);
        if (duplicateOrder) {
          const portfolio = workspace.toClientJSON().portfolio;
          return res.status(200).json({
            ok: true,
            duplicate: true,
            message: `Order ${duplicateOrder.orderId} was already processed.`,
            order: duplicateOrder,
            portfolio,
            summary: computePortfolioSummary(portfolio),
          });
        }
      }

      const priceInfo = await resolveServerMarketPrice(stock, req.body?.price);
      const marketPrice = priceInfo.price;
      if (!marketPrice || marketPrice <= 0) {
        return res.status(400).json({
          ok: false,
          error: `Current price for ${stock.symbol} is unavailable.`,
        });
      }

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
      const { reservedSellQtyBySymbol } = computePendingReservations(existingOrders);
      const reservedQty = reservedSellQtyBySymbol.get(stock.symbol) || 0;
      const sellableQty = Math.max(0, holding.qty - reservedQty);

      if (qty > sellableQty) {
        return res.status(400).json({
          ok: false,
          error:
            reservedQty > 0
              ? `Cannot sell ${qty} shares. You own ${holding.qty} (${reservedQty} locked in pending sell orders, ${sellableQty} available).`
              : `Cannot sell ${qty} shares. You currently own ${holding.qty} ${
                  holding.qty === 1 ? 'share' : 'shares'
                } of ${stock.symbol}.`,
        });
      }

      const shouldFillImmediately =
        orderType === 'MARKET' || (orderType === 'LIMIT' && marketPrice >= limitPrice);
      const nowIso = new Date().toISOString();
      const nowIst = formatIstDateTime(nowIso);
      const orderId = generateOrderId();

      // LIMIT SELL where marketPrice < limitPrice -> PENDING
      if (!shouldFillImmediately) {
        const pendingTotal = round2(qty * limitPrice);
        const pendingOrder = {
          orderId,
          clientRequestId,
          side: 'SELL',
          orderType: 'LIMIT',
          symbol: stock.symbol,
          name: stock.name || stock.symbol,
          qty,
          limitPrice,
          executionPrice: null,
          orderPrice: limitPrice,
          totalAmount: pendingTotal,
          charges: 0,
          status: 'PENDING',
          statusReason: `Waiting for market price (₹${marketPrice.toLocaleString(
            'en-IN'
          )}) to reach ≥ ₹${limitPrice.toLocaleString('en-IN')}`,
          realizedPnl: null,
          priceSource: priceInfo.priceSource,
          dataType: priceInfo.dataType,
          createdAt: nowIso,
          createdAtIst: nowIst,
          executedAt: null,
          executedAtIst: null,
          cancelledAt: null,
        };

        workspace.portfolio = {
          cash: round2(workspace.portfolio?.cash ?? INITIAL_USER_CASH),
          holdings,
          transactions: workspace.portfolio?.transactions || [],
          orders: [pendingOrder, ...existingOrders].slice(0, 300),
          snapshots: workspace.portfolio?.snapshots || [],
        };
        await workspace.save();

        const portfolio = workspace.toClientJSON().portfolio;
        return res.status(201).json({
          ok: true,
          message: `Limit SELL order ${orderId} placed for ${qty} ${stock.symbol} at ₹${limitPrice.toLocaleString(
            'en-IN'
          )} (Status: PENDING).`,
          order: pendingOrder,
          transaction: null,
          portfolio,
          summary: computePortfolioSummary(portfolio),
        });
      }

      // Immediate SELL execution (MARKET or marketable LIMIT SELL)
      const sellTotal = round2(qty * marketPrice);
      const costBasis = round2(qty * holding.avgPrice);
      const realizedPnl = round2(sellTotal - costBasis);
      const currentCash = round2(workspace.portfolio?.cash ?? INITIAL_USER_CASH);
      const newCash = round2(currentCash + sellTotal);

      if (qty === holding.qty) {
        holdings.splice(holdingIdx, 1);
      } else {
        // Partial sell preserves the original weighted-average purchase price
        holdings[holdingIdx] = {
          ...holding,
          qty: holding.qty - qty,
        };
      }

      const transaction = {
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        orderId,
        orderType,
        timestamp: nowIso,
        type: 'SELL',
        symbol: stock.symbol,
        name: stock.name || stock.symbol,
        qty,
        price: marketPrice,
        total: sellTotal,
        realizedPnl,
      };

      const filledOrder = {
        orderId,
        clientRequestId,
        side: 'SELL',
        orderType,
        symbol: stock.symbol,
        name: stock.name || stock.symbol,
        qty,
        limitPrice,
        executionPrice: marketPrice,
        orderPrice: marketPrice,
        totalAmount: sellTotal,
        charges: 0,
        status: 'FILLED',
        statusReason:
          orderType === 'LIMIT'
            ? `Limit sell filled immediately at ₹${marketPrice.toLocaleString('en-IN')}`
            : `Market sell executed at ₹${marketPrice.toLocaleString('en-IN')}`,
        realizedPnl,
        priceSource: priceInfo.priceSource,
        dataType: priceInfo.dataType,
        createdAt: nowIso,
        createdAtIst: nowIst,
        executedAt: nowIso,
        executedAtIst: nowIst,
        cancelledAt: null,
      };

      const transactions = [transaction, ...(workspace.portfolio?.transactions || [])].slice(0, 200);
      const orders = [filledOrder, ...existingOrders].slice(0, 300);

      const stocksMap = getStocksMap();
      const holdingsVal = holdings.reduce((sum, h) => {
        const ref = stocksMap[h.symbol];
        const markPrice = h.symbol === stock.symbol ? marketPrice : ref?.price ?? h.avgPrice;
        return sum + h.qty * markPrice;
      }, 0);
      const totalValue = round2(newCash + holdingsVal);

      const snapshots = [
        ...(workspace.portfolio?.snapshots || []),
        { timestamp: nowIso, totalValue },
      ].slice(-60);

      workspace.portfolio = {
        cash: newCash,
        holdings,
        transactions,
        orders,
        snapshots,
      };
      await workspace.save();

      const portfolio = workspace.toClientJSON().portfolio;
      return res.status(201).json({
        ok: true,
        message: `Sold ${qty} ${qty === 1 ? 'share' : 'shares'} of ${
          stock.symbol
        } at ₹${marketPrice.toLocaleString('en-IN')} (${orderId}).`,
        order: filledOrder,
        transaction,
        portfolio,
        summary: computePortfolioSummary(portfolio),
      });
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
    return await withUserPortfolioLock(req.userId, async () => {
      const workspace = await getOrCreateWorkspace(req.userId);
      const timestamp = new Date().toISOString();

      workspace.portfolio = {
        cash: INITIAL_USER_CASH,
        holdings: [],
        transactions: [],
        orders: [],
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
