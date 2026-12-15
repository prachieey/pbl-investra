import { STOCKS } from '../data/stocks.js';
import { apiRequest } from '../services/apiClient.js';
import {
  INITIAL_CASH as WORKSPACE_INITIAL_CASH,
  getActivePortfolio,
  getWorkspaceMode,
  replaceActivePortfolioFromServer,
  setActivePortfolio,
  subscribeWorkspace,
} from './workspaceManager.js';

export const INITIAL_CASH = WORKSPACE_INITIAL_CASH; // ₹10,00,000 Starting Virtual Capital

const NOTICE_KEY = 'investra_notice_v2_dismissed';

export function hasSeenV2ResetNotice() {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem(NOTICE_KEY) === 'true';
  } catch {
    return true;
  }
}

export function dismissV2ResetNotice() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(NOTICE_KEY, 'true');
  } catch (err) {
    console.warn('Could not save notice state:', err);
  }
}

const createDefaultPortfolio = () => ({
  cash: INITIAL_CASH,
  holdings: [],
  transactions: [],
  orders: [],
  snapshots: [
    {
      timestamp: new Date().toISOString(),
      totalValue: INITIAL_CASH,
    },
  ],
});

// Listeners for state change subscriptions across all components
const listeners = new Set();

function notifyListeners() {
  const current = getPortfolio();
  listeners.forEach((listener) => {
    try {
      listener(current);
    } catch (err) {
      console.error('Error in portfolio subscriber:', err);
    }
  });
}

// Keep portfolio subscribers synchronized whenever the active user/demo workspace switches
subscribeWorkspace(() => {
  notifyListeners();
});

/**
 * Loads portfolio from the active isolated workspace (MongoDB for real users, demo store for Demo Mode)
 */
export function getPortfolio() {
  const active = getActivePortfolio();
  if (!active || typeof active !== 'object' || typeof active.cash !== 'number') {
    return createDefaultPortfolio();
  }

  const snapshots = Array.isArray(active.snapshots) ? active.snapshots : [];
  return {
    cash: Math.round(active.cash * 100) / 100,
    holdings: Array.isArray(active.holdings) ? active.holdings : [],
    transactions: Array.isArray(active.transactions) ? active.transactions : [],
    orders: Array.isArray(active.orders) ? active.orders : [],
    snapshots:
      snapshots.length > 0
        ? snapshots.slice(-60)
        : [{ timestamp: new Date().toISOString(), totalValue: active.cash }],
  };
}

/**
 * Persists portfolio to the active isolated workspace and notifies subscribers
 */
export function savePortfolio(portfolio) {
  setActivePortfolio(portfolio);
}

/**
 * Resets portfolio back to initial virtual ₹10,00,000 cash, empty holdings, transactions, and snapshots
 */
export function resetPortfolio() {
  const fresh = createDefaultPortfolio();
  savePortfolio(fresh);
  return fresh;
}

/**
 * Subscribes to portfolio changes
 * @param {Function} listener
 * @returns {Function} unsubscribe
 */
export function subscribePortfolio(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Validates a share quantity
 * @param {any} qty
 * @returns {{ valid: boolean, parsedQty: number, error?: string }}
 */
function validateQuantity(qty) {
  if (qty === undefined || qty === null || qty === '') {
    return { valid: false, parsedQty: 0, error: 'Please enter a share quantity.' };
  }

  const num = Number(qty);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return { valid: false, parsedQty: 0, error: 'Quantity must be a positive whole number (no decimals or fractions).' };
  }

  if (num <= 0) {
    return { valid: false, parsedQty: 0, error: 'Quantity must be greater than 0.' };
  }

  return { valid: true, parsedQty: num };
}

function generateLocalOrderId() {
  const datePart = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(new Date())
    .replace(/-/g, '');
  const rand = Math.random().toString(16).slice(2, 8).toUpperCase().padEnd(6, '0');
  return `ORD-${datePart}-${rand}`;
}

function formatNowIst(iso) {
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(iso)) + ' IST'
  );
}

function getLocalPendingReservations(orders) {
  let reservedCash = 0;
  const reservedSellQty = new Map();
  for (const o of orders || []) {
    if (!o || o.status !== 'PENDING') continue;
    if (o.side === 'BUY') {
      reservedCash += Number(o.totalAmount) || 0;
    } else if (o.side === 'SELL') {
      const sym = String(o.symbol || '').toUpperCase();
      reservedSellQty.set(sym, (reservedSellQty.get(sym) || 0) + (Number(o.qty) || 0));
    }
  }
  return {
    reservedCash: Math.round(reservedCash * 100) / 100,
    reservedSellQty,
  };
}

/**
 * Executes a simulated BUY order (MARKET or LIMIT) in Demo Mode.
 * @param {string} symbol
 * @param {number|string} quantity
 * @param {{ orderType?: 'MARKET'|'LIMIT', limitPrice?: number|null, clientRequestId?: string }} [options]
 */
export function buyStock(symbol, quantity, options = {}) {
  const validation = validateQuantity(quantity);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }
  const qty = validation.parsedQty;

  if (!symbol) {
    return { ok: false, error: 'Stock symbol is required.' };
  }

  const orderType =
    typeof options.orderType === 'string' && options.orderType.toUpperCase() === 'LIMIT'
      ? 'LIMIT'
      : 'MARKET';
  let limitPrice = null;
  if (orderType === 'LIMIT') {
    const parsedLimit = Number(options.limitPrice);
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) {
      return { ok: false, error: 'Limit price must be a positive number.' };
    }
    limitPrice = Math.round(parsedLimit * 100) / 100;
  }

  const stock = STOCKS.find((s) => s.symbol.toUpperCase() === String(symbol).toUpperCase());
  if (!stock) {
    return { ok: false, error: `Stock symbol "${symbol}" was not found in the demo universe.` };
  }

  const current = getPortfolio();
  const existingOrders = Array.isArray(current.orders) ? current.orders : [];

  // Idempotency check in Demo Mode
  if (options.clientRequestId) {
    const dup = existingOrders.find((o) => o.clientRequestId === options.clientRequestId);
    if (dup) return { ok: true, duplicate: true, order: dup };
  }

  const { reservedCash } = getLocalPendingReservations(existingOrders);
  const availableCash = Math.round(Math.max(0, current.cash - reservedCash) * 100) / 100;

  const shouldFill = orderType === 'MARKET' || stock.price <= limitPrice;
  const orderPrice = shouldFill ? stock.price : limitPrice;
  const cost = Math.round(qty * orderPrice * 100) / 100;

  if (cost > availableCash) {
    const deficit = Math.round((cost - availableCash) * 100) / 100;
    return {
      ok: false,
      error: `Insufficient virtual cash. Order requires ₹${cost.toLocaleString('en-IN')}, but available balance is ₹${availableCash.toLocaleString('en-IN')} (short by ₹${deficit.toLocaleString('en-IN')}).`,
    };
  }

  const nowIso = new Date().toISOString();
  const nowIst = formatNowIst(nowIso);
  const orderId = generateLocalOrderId();

  if (!shouldFill) {
    const pendingOrder = {
      orderId,
      clientRequestId: options.clientRequestId || null,
      side: 'BUY',
      orderType: 'LIMIT',
      symbol: stock.symbol,
      name: stock.name,
      qty,
      limitPrice,
      executionPrice: null,
      orderPrice: limitPrice,
      totalAmount: cost,
      charges: 0,
      status: 'PENDING',
      statusReason: `Waiting for price (₹${stock.price.toLocaleString('en-IN')}) to reach ≤ ₹${limitPrice.toLocaleString('en-IN')}`,
      realizedPnl: null,
      priceSource: 'Demo Sandbox',
      dataType: 'SIMULATED',
      createdAt: nowIso,
      createdAtIst: nowIst,
      executedAt: null,
      executedAtIst: null,
      cancelledAt: null,
    };
    savePortfolio({
      ...current,
      orders: [pendingOrder, ...existingOrders].slice(0, 300),
    });
    return { ok: true, order: pendingOrder, transaction: null };
  }

  // Update or insert holding
  const existingIndex = current.holdings.findIndex(
    (h) => h.symbol.toUpperCase() === stock.symbol.toUpperCase()
  );
  let updatedHoldings = [...current.holdings];

  if (existingIndex >= 0) {
    const existing = updatedHoldings[existingIndex];
    const totalQty = existing.qty + qty;
    const totalCost = existing.qty * existing.avgPrice + cost;
    const newAvg = Math.round((totalCost / totalQty) * 100) / 100;
    updatedHoldings[existingIndex] = {
      symbol: stock.symbol,
      qty: totalQty,
      avgPrice: newAvg,
    };
  } else {
    updatedHoldings.push({
      symbol: stock.symbol,
      qty,
      avgPrice: stock.price,
    });
  }

  const newCash = Math.round((current.cash - cost) * 100) / 100;

  const transaction = {
    id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    orderId,
    orderType,
    timestamp: nowIso,
    type: 'BUY',
    symbol: stock.symbol,
    name: stock.name,
    qty,
    price: stock.price,
    total: cost,
  };

  const filledOrder = {
    orderId,
    clientRequestId: options.clientRequestId || null,
    side: 'BUY',
    orderType,
    symbol: stock.symbol,
    name: stock.name,
    qty,
    limitPrice,
    executionPrice: stock.price,
    orderPrice: stock.price,
    totalAmount: cost,
    charges: 0,
    status: 'FILLED',
    statusReason: `${orderType} buy executed at ₹${stock.price.toLocaleString('en-IN')}`,
    realizedPnl: null,
    priceSource: 'Demo Sandbox',
    dataType: 'SIMULATED',
    createdAt: nowIso,
    createdAtIst: nowIst,
    executedAt: nowIso,
    executedAtIst: nowIst,
    cancelledAt: null,
  };

  const stockMap = new Map(STOCKS.map((s) => [s.symbol, s]));
  const holdingsVal = updatedHoldings.reduce((sum, h) => {
    const s = stockMap.get(h.symbol);
    return sum + h.qty * (s ? s.price : h.avgPrice);
  }, 0);
  const totalValue = Math.round((newCash + holdingsVal) * 100) / 100;

  const updatedSnapshots = [...(current.snapshots || []), { timestamp: nowIso, totalValue }].slice(-60);

  savePortfolio({
    cash: newCash,
    holdings: updatedHoldings,
    transactions: [transaction, ...(current.transactions || [])],
    orders: [filledOrder, ...existingOrders].slice(0, 300),
    snapshots: updatedSnapshots,
  });
  return { ok: true, order: filledOrder, transaction };
}

/**
 * Executes a simulated SELL order (MARKET or LIMIT) in Demo Mode.
 * @param {string} symbol
 * @param {number|string} quantity
 * @param {{ orderType?: 'MARKET'|'LIMIT', limitPrice?: number|null, clientRequestId?: string }} [options]
 */
export function sellStock(symbol, quantity, options = {}) {
  const validation = validateQuantity(quantity);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }
  const qty = validation.parsedQty;

  if (!symbol) {
    return { ok: false, error: 'Stock symbol is required.' };
  }

  const orderType =
    typeof options.orderType === 'string' && options.orderType.toUpperCase() === 'LIMIT'
      ? 'LIMIT'
      : 'MARKET';
  let limitPrice = null;
  if (orderType === 'LIMIT') {
    const parsedLimit = Number(options.limitPrice);
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) {
      return { ok: false, error: 'Limit price must be a positive number.' };
    }
    limitPrice = Math.round(parsedLimit * 100) / 100;
  }

  const stock = STOCKS.find((s) => s.symbol.toUpperCase() === String(symbol).toUpperCase());
  if (!stock) {
    return { ok: false, error: `Stock symbol "${symbol}" was not found in the demo universe.` };
  }

  const current = getPortfolio();
  const existingOrders = Array.isArray(current.orders) ? current.orders : [];

  if (options.clientRequestId) {
    const dup = existingOrders.find((o) => o.clientRequestId === options.clientRequestId);
    if (dup) return { ok: true, duplicate: true, order: dup };
  }

  const holdingIndex = current.holdings.findIndex(
    (h) => h.symbol.toUpperCase() === stock.symbol.toUpperCase()
  );

  if (holdingIndex === -1) {
    return { ok: false, error: `You do not own any shares of ${stock.symbol}. Buy shares first before selling.` };
  }

  const holding = current.holdings[holdingIndex];
  const { reservedSellQty } = getLocalPendingReservations(existingOrders);
  const lockedQty = reservedSellQty.get(stock.symbol) || 0;
  const sellableQty = Math.max(0, holding.qty - lockedQty);

  if (qty > sellableQty) {
    return {
      ok: false,
      error:
        lockedQty > 0
          ? `Cannot sell ${qty} shares. You own ${holding.qty} (${lockedQty} reserved in pending sell orders, ${sellableQty} available).`
          : `Cannot sell ${qty} shares. You currently own ${holding.qty} ${holding.qty === 1 ? 'share' : 'shares'} of ${stock.symbol}.`,
    };
  }

  const shouldFill = orderType === 'MARKET' || stock.price >= limitPrice;
  const nowIso = new Date().toISOString();
  const nowIst = formatNowIst(nowIso);
  const orderId = generateLocalOrderId();

  if (!shouldFill) {
    const pendingTotal = Math.round(qty * limitPrice * 100) / 100;
    const pendingOrder = {
      orderId,
      clientRequestId: options.clientRequestId || null,
      side: 'SELL',
      orderType: 'LIMIT',
      symbol: stock.symbol,
      name: stock.name,
      qty,
      limitPrice,
      executionPrice: null,
      orderPrice: limitPrice,
      totalAmount: pendingTotal,
      charges: 0,
      status: 'PENDING',
      statusReason: `Waiting for price (₹${stock.price.toLocaleString('en-IN')}) to reach ≥ ₹${limitPrice.toLocaleString('en-IN')}`,
      realizedPnl: null,
      priceSource: 'Demo Sandbox',
      dataType: 'SIMULATED',
      createdAt: nowIso,
      createdAtIst: nowIst,
      executedAt: null,
      executedAtIst: null,
      cancelledAt: null,
    };
    savePortfolio({
      ...current,
      orders: [pendingOrder, ...existingOrders].slice(0, 300),
    });
    return { ok: true, order: pendingOrder, transaction: null };
  }

  const sellTotal = Math.round(qty * stock.price * 100) / 100;
  const costBasis = Math.round(qty * holding.avgPrice * 100) / 100;
  const realizedPnl = Math.round((sellTotal - costBasis) * 100) / 100;
  const newCash = Math.round((current.cash + sellTotal) * 100) / 100;

  let updatedHoldings = [...current.holdings];
  if (qty === holding.qty) {
    updatedHoldings.splice(holdingIndex, 1);
  } else {
    updatedHoldings[holdingIndex] = {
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
    name: stock.name,
    qty,
    price: stock.price,
    total: sellTotal,
    realizedPnl,
  };

  const filledOrder = {
    orderId,
    clientRequestId: options.clientRequestId || null,
    side: 'SELL',
    orderType,
    symbol: stock.symbol,
    name: stock.name,
    qty,
    limitPrice,
    executionPrice: stock.price,
    orderPrice: stock.price,
    totalAmount: sellTotal,
    charges: 0,
    status: 'FILLED',
    statusReason: `${orderType} sell executed at ₹${stock.price.toLocaleString('en-IN')}`,
    realizedPnl,
    priceSource: 'Demo Sandbox',
    dataType: 'SIMULATED',
    createdAt: nowIso,
    createdAtIst: nowIst,
    executedAt: nowIso,
    executedAtIst: nowIst,
    cancelledAt: null,
  };

  const stockMap = new Map(STOCKS.map((s) => [s.symbol, s]));
  const holdingsVal = updatedHoldings.reduce((sum, h) => {
    const s = stockMap.get(h.symbol);
    return sum + h.qty * (s ? s.price : h.avgPrice);
  }, 0);
  const totalValue = Math.round((newCash + holdingsVal) * 100) / 100;

  const updatedSnapshots = [...(current.snapshots || []), { timestamp: nowIso, totalValue }].slice(-60);

  savePortfolio({
    cash: newCash,
    holdings: updatedHoldings,
    transactions: [transaction, ...(current.transactions || [])],
    orders: [filledOrder, ...existingOrders].slice(0, 300),
    snapshots: updatedSnapshots,
  });
  return { ok: true, order: filledOrder, transaction };
}

/**
 * Cancels a PENDING limit order in Demo Mode.
 */
export function cancelOrderLocal(orderId) {
  const current = getPortfolio();
  const orders = [...(current.orders || [])];
  const idx = orders.findIndex((o) => o.orderId === orderId);
  if (idx === -1) return { ok: false, error: `Order "${orderId}" was not found.` };
  if (orders[idx].status !== 'PENDING') {
    return { ok: false, error: `Only PENDING orders can be cancelled.` };
  }
  orders[idx] = {
    ...orders[idx],
    status: 'CANCELLED',
    statusReason: 'Cancelled by user',
    cancelledAt: new Date().toISOString(),
  };
  savePortfolio({ ...current, orders });
  return { ok: true, order: orders[idx] };
}

/**
 * Executes a BUY order via the backend REST API for authenticated users
 * (server resolves authoritative market price — client price is never sent),
 * or locally for Demo Mode.
 */
export async function buyStockAsync(symbol, quantity, options = {}) {
  if (getWorkspaceMode() !== 'authenticated') {
    return buyStock(symbol, quantity, options);
  }

  const orderType =
    typeof options.orderType === 'string' && options.orderType.toUpperCase() === 'LIMIT'
      ? 'LIMIT'
      : 'MARKET';

  const res = await apiRequest('/api/portfolio/buy', {
    method: 'POST',
    body: {
      symbol: String(symbol || '').trim().toUpperCase(),
      quantity: Number(quantity),
      orderType,
      ...(orderType === 'LIMIT' ? { limitPrice: Number(options.limitPrice) } : {}),
      ...(options.clientRequestId ? { clientRequestId: options.clientRequestId } : {}),
    },
  });

  if (!res.ok) {
    return { ok: false, error: res.error || 'Failed to place buy order.' };
  }

  if (res.data?.portfolio) {
    replaceActivePortfolioFromServer(res.data.portfolio);
  }
  return {
    ok: true,
    duplicate: Boolean(res.data?.duplicate),
    order: res.data?.order,
    transaction: res.data?.transaction,
    portfolio: res.data?.portfolio,
    summary: res.data?.summary,
  };
}

/**
 * Executes a SELL order via the backend REST API for authenticated users
 * (server resolves authoritative market price — client price is never sent),
 * or locally for Demo Mode.
 */
export async function sellStockAsync(symbol, quantity, options = {}) {
  if (getWorkspaceMode() !== 'authenticated') {
    return sellStock(symbol, quantity, options);
  }

  const orderType =
    typeof options.orderType === 'string' && options.orderType.toUpperCase() === 'LIMIT'
      ? 'LIMIT'
      : 'MARKET';

  const res = await apiRequest('/api/portfolio/sell', {
    method: 'POST',
    body: {
      symbol: String(symbol || '').trim().toUpperCase(),
      quantity: Number(quantity),
      orderType,
      ...(orderType === 'LIMIT' ? { limitPrice: Number(options.limitPrice) } : {}),
      ...(options.clientRequestId ? { clientRequestId: options.clientRequestId } : {}),
    },
  });

  if (!res.ok) {
    return { ok: false, error: res.error || 'Failed to place sell order.' };
  }

  if (res.data?.portfolio) {
    replaceActivePortfolioFromServer(res.data.portfolio);
  }
  return {
    ok: true,
    duplicate: Boolean(res.data?.duplicate),
    order: res.data?.order,
    transaction: res.data?.transaction,
    portfolio: res.data?.portfolio,
    summary: res.data?.summary,
  };
}

/**
 * Cancels a PENDING limit order via the backend REST API for authenticated users,
 * or locally for Demo Mode.
 */
export async function cancelOrderAsync(orderId) {
  if (getWorkspaceMode() !== 'authenticated') {
    return cancelOrderLocal(orderId);
  }

  const res = await apiRequest(`/api/portfolio/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: 'POST',
  });

  if (!res.ok) {
    return { ok: false, error: res.error || 'Failed to cancel order.' };
  }

  if (res.data?.portfolio) {
    replaceActivePortfolioFromServer(res.data.portfolio);
  }
  return {
    ok: true,
    order: res.data?.order,
    portfolio: res.data?.portfolio,
    summary: res.data?.summary,
  };
}

/**
 * Resets portfolio via the backend REST API for authenticated users,
 * or locally for Demo Mode.
 */
export async function resetPortfolioAsync() {
  if (getWorkspaceMode() !== 'authenticated') {
    return { ok: true, portfolio: resetPortfolio() };
  }

  const res = await apiRequest('/api/portfolio/reset', { method: 'POST' });
  if (!res.ok) {
    return { ok: false, error: res.error || 'Failed to reset portfolio.' };
  }

  if (res.data?.portfolio) {
    replaceActivePortfolioFromServer(res.data.portfolio);
  }
  return { ok: true, portfolio: res.data?.portfolio || getPortfolio() };
}

/**
 * Calculates current portfolio metrics based on active stock prices and store state.
 * Strictly separates Today's P&L (relative to beginning-of-session baseline)
 * from Overall / Unrealized P&L (relative to weighted-average buy price and initial capital).
 * @param {object} [portfolioState]
 */
export function computePortfolioMetrics(portfolioState) {
  const portfolio = portfolioState || getPortfolio();
  const stockMap = new Map(STOCKS.map((s) => [s.symbol, s]));
  const transactions = Array.isArray(portfolio.transactions) ? portfolio.transactions : [];
  const holdings = Array.isArray(portfolio.holdings) ? portfolio.holdings : [];
  const cash = Math.round((portfolio.cash ?? INITIAL_CASH) * 100) / 100;

  // Determine today's date in IST (Asia/Kolkata) to isolate today's trades
  const todayIst = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const todaysTransactions = transactions.filter((tx) => {
    if (!tx?.timestamp) return false;
    const d = new Date(tx.timestamp);
    if (Number.isNaN(d.getTime())) return false;
    const txIst = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
    return txIst === todayIst;
  });

  // Track shares purchased during today's session so per-holding Today's P&L
  // uses previous close for carry-over shares and execution price for today's buys.
  const boughtTodayBySymbol = new Map();
  for (const tx of todaysTransactions) {
    if (tx.type === 'BUY') {
      const prev = boughtTodayBySymbol.get(tx.symbol) || { qty: 0, total: 0 };
      prev.qty += Number(tx.qty) || 0;
      prev.total += Number(tx.total) || 0;
      boughtTodayBySymbol.set(tx.symbol, prev);
    }
  }

  let totalHoldingsValue = 0;
  let totalInvestedCost = 0;

  // Realized P&L from all SELL transactions
  const realizedPnL =
    Math.round(
      transactions
        .filter((tx) => tx.type === 'SELL' && typeof tx.realizedPnl === 'number')
        .reduce((sum, tx) => sum + tx.realizedPnl, 0) * 100
    ) / 100;

  const enrichedHoldings = holdings.map((item) => {
    const stock = stockMap.get(item.symbol);
    const currentPrice = stock ? stock.price : item.avgPrice;
    const prevClose = stock?.previousClose ?? stock?.open ?? currentPrice;
    const value = Math.round(item.qty * currentPrice * 100) / 100;
    const cost = Math.round(item.qty * item.avgPrice * 100) / 100;
    const pnl = Math.round((value - cost) * 100) / 100;
    const pnlPercent = cost > 0 ? Math.round((pnl / cost) * 10000) / 100 : 0;

    // Per-holding Today's P&L (kept strictly separate from overall unrealized P&L)
    const boughtToday = boughtTodayBySymbol.get(item.symbol);
    const intradayQty = boughtToday ? Math.min(item.qty, boughtToday.qty) : 0;
    const intradayAvg =
      boughtToday && boughtToday.qty > 0 ? boughtToday.total / boughtToday.qty : currentPrice;
    const carryOverQty = Math.max(0, item.qty - intradayQty);

    const todayPnl =
      Math.round(
        (carryOverQty * (currentPrice - prevClose) + intradayQty * (currentPrice - intradayAvg)) *
          100
      ) / 100;
    const todayBaseline =
      Math.round((carryOverQty * prevClose + intradayQty * intradayAvg) * 100) / 100;
    const todayPnlPercent =
      todayBaseline > 0 ? Math.round((todayPnl / todayBaseline) * 10000) / 100 : 0;

    totalHoldingsValue += value;
    totalInvestedCost += cost;

    return {
      symbol: item.symbol,
      qty: item.qty,
      avgPrice: item.avgPrice,
      currentPrice,
      prevClose,
      value,
      cost,
      unrealizedPnl: pnl,
      unrealizedPnlPercent: pnlPercent,
      dayChange: todayPnl,
      todayPnl,
      todayPnlPercent,
      stockName: stock?.name || item.symbol,
      sector: stock?.sector || 'Other',
      sparkline: stock?.sparkline || [],
    };
  });

  totalHoldingsValue = Math.round(totalHoldingsValue * 100) / 100;
  totalInvestedCost = Math.round(totalInvestedCost * 100) / 100;

  const totalPortfolioValue = Math.round((cash + totalHoldingsValue) * 100) / 100;
  const unrealizedPnL = Math.round((totalHoldingsValue - totalInvestedCost) * 100) / 100;
  const unrealizedPnLPercent =
    totalInvestedCost > 0 ? Math.round((unrealizedPnL / totalInvestedCost) * 10000) / 100 : 0;

  // Overall / Total P&L = Unrealized + Realized (relative to ₹10,00,000 initial capital)
  const overallPnL = Math.round((unrealizedPnL + realizedPnL) * 100) / 100;
  const overallPnLPercent =
    INITIAL_CASH > 0 ? Math.round((overallPnL / INITIAL_CASH) * 10000) / 100 : 0;

  // Reconstruct beginning-of-session portfolio value (baseline) by reversing today's IST trades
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

  let startOfDayHoldingsVal = 0;
  for (const [sym, qty] of startOfDayQtyMap.entries()) {
    if (qty <= 0) continue;
    const stock = stockMap.get(sym);
    const baselinePrice = stock?.previousClose ?? stock?.open ?? stock?.price ?? 0;
    startOfDayHoldingsVal += qty * baselinePrice;
  }

  const sessionStartValue =
    Math.round((Math.max(0, startOfDayCash) + startOfDayHoldingsVal) * 100) / 100;
  const todayPnL = Math.round((totalPortfolioValue - sessionStartValue) * 100) / 100;
  const todayPnLPercent =
    sessionStartValue > 0 ? Math.round((todayPnL / sessionStartValue) * 10000) / 100 : 0;

  // Add allocation percentages to enriched holdings
  const holdingsWithAllocation = enrichedHoldings.map((h) => ({
    ...h,
    allocationPercent:
      totalPortfolioValue > 0
        ? Math.round((h.value / totalPortfolioValue) * 1000) / 10
        : 0,
  }));

  const orders = Array.isArray(portfolio.orders) ? portfolio.orders : [];
  const { reservedCash, reservedSellQty } = getLocalPendingReservations(orders);
  const availableCash = Math.round(Math.max(0, cash - reservedCash) * 100) / 100;

  return {
    cash,
    reservedCash,
    availableCash,
    reservedSellQty,
    investedAmount: totalInvestedCost,
    holdingsValue: totalHoldingsValue,
    totalPortfolioValue,
    sessionStartValue,
    todayPnL,
    todayPnLPercent,
    dayChangeAmount: todayPnL,
    dayChangePercent: todayPnLPercent,
    overallPnL,
    overallPnLPercent,
    totalPnL: overallPnL,
    totalPnLPercent: overallPnLPercent,
    unrealizedPnL,
    unrealizedPnLPercent,
    realizedPnL,
    holdings: holdingsWithAllocation,
    hasHoldings: holdingsWithAllocation.length > 0,
    transactions,
    hasTransactions: transactions.length > 0,
    orders,
    pendingOrdersCount: orders.filter((o) => o?.status === 'PENDING').length,
    snapshots: portfolio.snapshots || [],
  };
}
