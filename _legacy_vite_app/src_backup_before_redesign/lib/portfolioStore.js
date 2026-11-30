import { STOCKS } from '../data/stocks.js';

const STORAGE_KEY = 'investra_portfolio_v2';
const NOTICE_KEY = 'investra_notice_v2_dismissed';
export const INITIAL_CASH = 1000000; // ₹10,00,000 Starting Virtual Capital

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
  holdings: [], // [{ symbol: 'RELIANCE', qty: 10, avgPrice: 2850 }]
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

/**
 * Loads portfolio from localStorage with safe migration and fallback
 */
export function getPortfolio() {
  if (typeof window === 'undefined') return createDefaultPortfolio();

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultPortfolio();
      savePortfolio(initial);
      return initial;
    }

    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || typeof parsed.cash !== 'number') {
      const initial = createDefaultPortfolio();
      savePortfolio(initial);
      return initial;
    }

    // Safe migration: ensure snapshots array exists
    const snapshots = Array.isArray(parsed.snapshots) ? parsed.snapshots : [];
    if (snapshots.length === 0) {
      snapshots.push({
        timestamp: new Date().toISOString(),
        totalValue: parsed.cash,
      });
    }

    return {
      cash: Math.round(parsed.cash * 100) / 100,
      holdings: Array.isArray(parsed.holdings) ? parsed.holdings : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      snapshots: snapshots.slice(-60),
    };
  } catch (error) {
    console.warn('Failed to parse portfolio from localStorage, resetting to default:', error);
    const initial = createDefaultPortfolio();
    savePortfolio(initial);
    return initial;
  }
}

/**
 * Persists portfolio to localStorage and notifies subscribers
 */
export function savePortfolio(portfolio) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(portfolio));
    notifyListeners();
  } catch (err) {
    console.error('Failed to save portfolio to localStorage:', err);
  }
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
 * Calculates current portfolio metrics based on active stock prices and store state
 * @param {object} [portfolioState]
 */
export function computePortfolioMetrics(portfolioState) {
  const portfolio = portfolioState || getPortfolio();
  const stockMap = new Map(STOCKS.map((s) => [s.symbol, s]));

  let totalHoldingsValue = 0;
  let totalInvestedCost = 0;
  let dayChangeAmount = 0;

  // Realized P&L from all SELL transactions
  const realizedPnL = Math.round(
    (portfolio.transactions || [])
      .filter((tx) => tx.type === 'SELL' && typeof tx.realizedPnl === 'number')
      .reduce((sum, tx) => sum + tx.realizedPnl, 0) * 100
  ) / 100;

  const enrichedHoldings = (portfolio.holdings || []).map((item) => {
    const stock = stockMap.get(item.symbol);
    const currentPrice = stock ? stock.price : item.avgPrice;
    const prevClose = stock ? stock.previousClose : item.avgPrice;
    const value = Math.round(item.qty * currentPrice * 100) / 100;
    const cost = Math.round(item.qty * item.avgPrice * 100) / 100;
    const pnl = Math.round((value - cost) * 100) / 100;
    const pnlPercent = cost > 0 ? Math.round((pnl / cost) * 10000) / 100 : 0;
    const dayChange = Math.round(item.qty * (currentPrice - prevClose) * 100) / 100;

    totalHoldingsValue += value;
    totalInvestedCost += cost;
    dayChangeAmount += dayChange;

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
      dayChange,
      stockName: stock?.name || item.symbol,
      sector: stock?.sector || 'Other',
      sparkline: stock?.sparkline || [],
    };
  });

  totalHoldingsValue = Math.round(totalHoldingsValue * 100) / 100;
  totalInvestedCost = Math.round(totalInvestedCost * 100) / 100;
  dayChangeAmount = Math.round(dayChangeAmount * 100) / 100;

  const totalPortfolioValue = Math.round((portfolio.cash + totalHoldingsValue) * 100) / 100;
  const unrealizedPnL = Math.round((totalHoldingsValue - totalInvestedCost) * 100) / 100;
  const unrealizedPnLPercent =
    totalInvestedCost > 0 ? Math.round((unrealizedPnL / totalInvestedCost) * 10000) / 100 : 0;

  // Add allocation percentages to enriched holdings
  const holdingsWithAllocation = enrichedHoldings.map((h) => ({
    ...h,
    allocationPercent:
      totalPortfolioValue > 0
        ? Math.round((h.value / totalPortfolioValue) * 1000) / 10
        : 0,
  }));

  // Day change percent relative to previous day total value
  const previousPortfolioValue = totalPortfolioValue - dayChangeAmount;
  const dayChangePercent =
    previousPortfolioValue > 0
      ? Math.round((dayChangeAmount / previousPortfolioValue) * 10000) / 100
      : 0;

  return {
    cash: Math.round(portfolio.cash * 100) / 100,
    investedAmount: totalInvestedCost,
    holdingsValue: totalHoldingsValue,
    totalPortfolioValue,
    totalPnL: unrealizedPnL, // backward compatibility
    totalPnLPercent: unrealizedPnLPercent,
    unrealizedPnL,
    unrealizedPnLPercent,
    realizedPnL,
    dayChangeAmount,
    dayChangePercent,
    holdings: holdingsWithAllocation,
    hasHoldings: holdingsWithAllocation.length > 0,
    transactions: portfolio.transactions || [],
    hasTransactions: (portfolio.transactions || []).length > 0,
    snapshots: portfolio.snapshots || [],
  };
}
