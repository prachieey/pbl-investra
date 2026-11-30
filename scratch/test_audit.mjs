// Automated Audit Test Script
const memoryStorage = {};
global.window = {
  localStorage: {
    getItem: (key) => memoryStorage[key] || null,
    setItem: (key, val) => {
      memoryStorage[key] = String(val);
    },
    removeItem: (key) => {
      delete memoryStorage[key];
    },
    clear: () => {
      Object.keys(memoryStorage).forEach((k) => delete memoryStorage[k]);
    },
  },
};
global.localStorage = global.window.localStorage;

import { STOCKS } from '../_legacy_vite_app/src/data/stocks.js';
import {
  buyStock,
  sellStock,
  getPortfolio,
  resetPortfolio,
  INITIAL_CASH,
} from '../_legacy_vite_app/src/lib/portfolioStore.js';
import {
  getWatchlist,
} from '../_legacy_vite_app/src/lib/watchlistStore.js';
import {
  formatINR,
  formatPercent,
  compactNumber,
} from '../_legacy_vite_app/src/lib/format.js';

console.log('=== INVESTRA AI COMPREHENSIVE AUDIT TEST ===\n');

// 1. PAPER TRADING SCENARIOS
console.log('--- 1. Testing Paper Trading Math ---');
resetPortfolio();
let p = getPortfolio();
console.log(`Initial Cash: ₹${p.cash.toLocaleString('en-IN')}`);
if (p.cash !== INITIAL_CASH) throw new Error('Initial cash mismatch');

// A. Buy 10 shares of RELIANCE
const rel = STOCKS.find((s) => s.symbol === 'RELIANCE');
const buy1 = buyStock('RELIANCE', 10);
console.log(`Buy 10 RELIANCE @ ₹${rel.price}:`, buy1.ok ? 'SUCCESS' : buy1.error);
p = getPortfolio();
const h1 = p.holdings.find((h) => h.symbol === 'RELIANCE');
console.log(`   Holding: ${h1.qty} shares @ avg ₹${h1.avgPrice}, Cash remaining: ₹${p.cash.toLocaleString('en-IN')}`);

// B. Buy more (weighted average price test)
const _buy2 = buyStock('RELIANCE', 10);
p = getPortfolio();
const h2 = p.holdings.find((h) => h.symbol === 'RELIANCE');
console.log(`Buy 10 more RELIANCE: ${h2.qty} shares @ avg ₹${h2.avgPrice}`);
if (h2.qty !== 20 || h2.avgPrice !== rel.price) {
  throw new Error('Weighted average calculation failed');
}

// C. Buy another stock
const tcs = STOCKS.find((s) => s.symbol === 'TCS');
const buy3 = buyStock('TCS', 5);
p = getPortfolio();
console.log(`Buy 5 TCS @ ₹${tcs.price}:`, buy3.ok ? 'SUCCESS' : buy3.error);

// D. Sell partial (e.g. sell 10 of 20 RELIANCE)
const sell1 = sellStock('RELIANCE', 10);
p = getPortfolio();
const h3 = p.holdings.find((h) => h.symbol === 'RELIANCE');
console.log(`Partial sell 10 RELIANCE:`, sell1.ok ? 'SUCCESS' : sell1.error);
console.log(`   Holding remaining: ${h3.qty} shares @ avg ₹${h3.avgPrice}`);
if (h3.qty !== 10) throw new Error('Partial sell failed');

// E. Sell all remaining RELIANCE
const sell2 = sellStock('RELIANCE', 10);
p = getPortfolio();
const h4 = p.holdings.find((h) => h.symbol === 'RELIANCE');
console.log(`Sell remaining 10 RELIANCE:`, sell2.ok ? 'SUCCESS' : sell2.error);
console.log(`   RELIANCE holding exists?`, !!h4);
if (h4) throw new Error('Sell all failed: holding still exists');

// F. Oversell (try to sell 10 TCS when owning 5)
const sellOversell = sellStock('TCS', 10);
console.log(`Oversell 10 TCS (owns 5): Expected FAIL ->`, sellOversell.ok ? 'UNEXPECTED SUCCESS' : `BLOCKED: "${sellOversell.error}"`);
if (sellOversell.ok) throw new Error('Oversell was not blocked');

// G. Insufficient cash
const hugeQty = 100000;
const buyHuge = buyStock('TCS', hugeQty);
console.log(`Buy 100,000 TCS (insufficient cash): Expected FAIL ->`, buyHuge.ok ? 'UNEXPECTED SUCCESS' : `BLOCKED: "${buyHuge.error}"`);
if (buyHuge.ok) throw new Error('Insufficient cash was not blocked');

// H. Invalid quantities (0, negative, decimal, string)
const qty0 = buyStock('TCS', 0);
console.log(`Buy qty 0: Expected FAIL ->`, qty0.ok ? 'UNEXPECTED SUCCESS' : `BLOCKED: "${qty0.error}"`);
const qtyNeg = buyStock('TCS', -5);
console.log(`Buy qty -5: Expected FAIL ->`, qtyNeg.ok ? 'UNEXPECTED SUCCESS' : `BLOCKED: "${qtyNeg.error}"`);
const qtyDec = buyStock('TCS', 2.5);
console.log(`Buy qty 2.5: Expected FAIL ->`, qtyDec.ok ? 'UNEXPECTED SUCCESS' : `BLOCKED: "${qtyDec.error}"`);
const qtyEmpty = buyStock('TCS', '');
console.log(`Buy qty "": Expected FAIL ->`, qtyEmpty.ok ? 'UNEXPECTED SUCCESS' : `BLOCKED: "${qtyEmpty.error}"`);

// I. Reset
resetPortfolio();
p = getPortfolio();
console.log(`After Reset: Cash: ₹${p.cash.toLocaleString('en-IN')}, Holdings: ${p.holdings.length}`);
if (p.cash !== INITIAL_CASH || p.holdings.length !== 0) throw new Error('Reset failed');

// 2. CORRUPT LOCALSTORAGE RESILIENCE
console.log('\n--- 2. Testing Corrupt LocalStorage Resilience ---');
localStorage.setItem('investra_portfolio_v2', '{"cash": "corrupt json string');
const safePort = getPortfolio();
console.log(`Corrupt portfolio fallback cash: ₹${safePort.cash.toLocaleString('en-IN')}, Holdings: ${safePort.holdings.length}`);
if (safePort.cash !== INITIAL_CASH) throw new Error('Corrupt portfolio fallback failed');

localStorage.setItem('investra_watchlist_v1', 'INVALID_NOT_JSON');
const safeWatch = getWatchlist();
console.log(`Corrupt watchlist fallback:`, safeWatch);
if (!Array.isArray(safeWatch) || safeWatch.length === 0) throw new Error('Corrupt watchlist fallback failed');

// 3. NUMBER FORMATTING & NULL SAFETY
console.log('\n--- 3. Testing Number Formatting & Null Safety ---');
console.log('formatINR(0):', formatINR(0));
console.log('formatINR(1250000.5, true):', formatINR(1250000.5, true));
console.log('formatINR(-0):', formatINR(-0));
console.log('formatINR(NaN):', formatINR(NaN));
console.log('formatINR(Infinity):', formatINR(Infinity));
console.log('formatPercent(0):', formatPercent(0));
console.log('formatPercent(-0):', formatPercent(-0));
console.log('formatPercent(-0.00001):', formatPercent(-0.00001));
console.log('formatPercent(3.456):', formatPercent(3.456));
console.log('formatPercent(-2.1):', formatPercent(-2.1));
console.log('formatPercent(NaN):', formatPercent(NaN));
console.log('compactNumber(19920000000):', compactNumber(19920000000));
console.log('compactNumber(NaN):', compactNumber(NaN));

// 4. SPOT-CHECK 3 STOCKS FROM REAL SNAPSHOT
console.log('\n--- 4. Spot-Checking 3 Real Market Snapshot Equities ---');
const spotSymbols = ['RELIANCE', 'TCS', 'INFY'];
spotSymbols.forEach((sym) => {
  const s = STOCKS.find((item) => item.symbol === sym);
  console.log(`[SPOT CHECK] ${s.symbol} (${s.yahooTicker}):`);
  console.log(`   Price: ₹${s.price.toFixed(2)} | Change: ${s.change >= 0 ? '+' : ''}${s.change.toFixed(2)} (${formatPercent(s.changePercent)})`);
  console.log(`   P/E: ${s.pe !== null ? `${s.pe}x` : 'N/A'} | Market Cap: ${s.marketCapLabel}`);
  console.log(`   52W Range: ₹${s.low52} - ₹${s.high52} | Session Range: ₹${s.dayLow} - ₹${s.dayHigh}`);
  console.log(`   History points: ${s.history.length} daily closes | Data Source: ${s.dataSource}`);
  if (s.isFallback) throw new Error(`Stock ${sym} unexpectedly flagged as fallback`);
  if (!s.price || s.price <= 0) throw new Error(`Stock ${sym} has invalid price: ${s.price}`);
  if (s.history.length !== 90) throw new Error(`Stock ${sym} history length mismatch: ${s.history.length}`);
});

console.log('\n=== AUDIT SCRIPT COMPLETED ===');
