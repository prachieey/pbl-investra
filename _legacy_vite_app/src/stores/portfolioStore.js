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

/**
 * Executes a simulated BUY order at the stock's current demo price
 * @param {string} symbol
 * @param {number|string} quantity
 * @returns {{ ok: boolean, transaction?: object, error?: string }}
 */
export function buyStock(symbol, quantity) {
  const validation = validateQuantity(quantity);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }
  const qty = validation.parsedQty;

  if (!symbol) {
    return { ok: false, error: 'Stock symbol is required.' };
  }

  const stock = STOCKS.find((s) => s.symbol.toUpperCase() === String(symbol).toUpperCase());
  if (!stock) {
    return { ok: false, error: `Stock symbol "${symbol}" was not found in the demo universe.` };
  }

  const current = getPortfolio();
  const cost = Math.round(qty * stock.price * 100) / 100;

  if (cost > current.cash) {
    const deficit = Math.round((cost - current.cash) * 100) / 100;
    return {
      ok: false,
      error: `Insufficient virtual cash. Order requires ₹${cost.toLocaleString('en-IN')}, but available balance is ₹${current.cash.toLocaleString('en-IN')} (short by ₹${deficit.toLocaleString('en-IN')}).`,
    };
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
    timestamp: new Date().toISOString(),
    type: 'BUY',
    symbol: stock.symbol,
    name: stock.name,
    qty,
    price: stock.price,
    total: cost,
  };

  // Compute snapshot total portfolio value
  const stockMap = new Map(STOCKS.map((s) => [s.symbol, s]));
  const holdingsVal = updatedHoldings.reduce((sum, h) => {
    const s = stockMap.get(h.symbol);
    return sum + h.qty * (s ? s.price : h.avgPrice);
  }, 0);
  const totalValue = Math.round((newCash + holdingsVal) * 100) / 100;

  const newSnapshot = {
    timestamp: transaction.timestamp,
    totalValue,
  };

  const updatedSnapshots = [...(current.snapshots || []), newSnapshot].slice(-60);

  const newPortfolio = {
    cash: newCash,
    holdings: updatedHoldings,
    transactions: [transaction, ...(current.transactions || [])],
    snapshots: updatedSnapshots,
  };

  savePortfolio(newPortfolio);
  return { ok: true, transaction };
}

/**
 * Executes a simulated SELL order
 * @param {string} symbol
 * @param {number|string} quantity
 * @returns {{ ok: boolean, transaction?: object, error?: string }}
 */
export function sellStock(symbol, quantity) {
  const validation = validateQuantity(quantity);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }
  const qty = validation.parsedQty;

  if (!symbol) {
    return { ok: false, error: 'Stock symbol is required.' };
  }

  const stock = STOCKS.find((s) => s.symbol.toUpperCase() === String(symbol).toUpperCase());
  if (!stock) {
    return { ok: false, error: `Stock symbol "${symbol}" was not found in the demo universe.` };
  }

  const current = getPortfolio();
  const holdingIndex = current.holdings.findIndex(
    (h) => h.symbol.toUpperCase() === stock.symbol.toUpperCase()
  );

  if (holdingIndex === -1) {
    return { ok: false, error: `You do not own any shares of ${stock.symbol}. Buy shares first before selling.` };
  }

  const holding = current.holdings[holdingIndex];
  if (qty > holding.qty) {
    return {
      ok: false,
      error: `Cannot sell ${qty} shares. You currently own ${holding.qty} ${holding.qty === 1 ? 'share' : 'shares'} of ${stock.symbol}.`,
    };
  }

  const sellTotal = Math.round(qty * stock.price * 100) / 100;
  const costBasis = Math.round(qty * holding.avgPrice * 100) / 100;
  const realizedPnl = Math.round((sellTotal - costBasis) * 100) / 100;
  const newCash = Math.round((current.cash + sellTotal) * 100) / 100;

  let updatedHoldings = [...current.holdings];
  if (qty === holding.qty) {
    // Completely sold out
    updatedHoldings.splice(holdingIndex, 1);
  } else {
    // Partial sell: keep original avgPrice
    updatedHoldings[holdingIndex] = {
      ...holding,
      qty: holding.qty - qty,
    };
  }

  const transaction = {
    id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    type: 'SELL',
    symbol: stock.symbol,
    name: stock.name,
    qty,
    price: stock.price,
    total: sellTotal,
    realizedPnl,
  };

  // Compute snapshot total portfolio value
  const stockMap = new Map(STOCKS.map((s) => [s.symbol, s]));
  const holdingsVal = updatedHoldings.reduce((sum, h) => {
    const s = stockMap.get(h.symbol);
    return sum + h.qty * (s ? s.price : h.avgPrice);
  }, 0);
  const totalValue = Math.round((newCash + holdingsVal) * 100) / 100;

  const newSnapshot = {
    timestamp: transaction.timestamp,
    totalValue,
  };

  const updatedSnapshots = [...(current.snapshots || []), newSnapshot].slice(-60);

  const newPortfolio = {
    cash: newCash,
    holdings: updatedHoldings,
    transactions: [transaction, ...(current.transactions || [])],
    snapshots: updatedSnapshots,
  };

  savePortfolio(newPortfolio);
  return { ok: true, transaction };
}

/**
 * Executes a BUY order via the backend REST API for authenticated users,
 * or locally for Demo Mode.
 */
export async function buyStockAsync(symbol, quantity) {
  if (getWorkspaceMode() !== 'authenticated') {
    return buyStock(symbol, quantity);
  }

  const stock = STOCKS.find((s) => s.symbol.toUpperCase() === String(symbol).toUpperCase());
  const res = await apiRequest('/api/portfolio/buy', {
    method: 'POST',
    body: {
      symbol: String(symbol || '').trim().toUpperCase(),
      quantity: Number(quantity),
      ...(stock && typeof stock.price === 'number' ? { price: stock.price } : {}),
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
    transaction: res.data?.transaction,
    portfolio: res.data?.portfolio,
    summary: res.data?.summary,
  };
}

/**
 * Executes a SELL order via the backend REST API for authenticated users,
 * or locally for Demo Mode.
 */
export async function sellStockAsync(symbol, quantity) {
  if (getWorkspaceMode() !== 'authenticated') {
    return sellStock(symbol, quantity);
  }

  const stock = STOCKS.find((s) => s.symbol.toUpperCase() === String(symbol).toUpperCase());
  const res = await apiRequest('/api/portfolio/sell', {
    method: 'POST',
    body: {
      symbol: String(symbol || '').trim().toUpperCase(),
      quantity: Number(quantity),
      ...(stock && typeof stock.price === 'number' ? { price: stock.price } : {}),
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
    transaction: res.data?.transaction,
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

  return {
    cash,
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
    snapshots: portfolio.snapshots || [],
  };
}
