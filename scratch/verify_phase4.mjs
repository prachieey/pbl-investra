// Polyfill window and localStorage for node test runner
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

import { STOCKS } from '../src/data/stocks.js';
import {
  calculatePeriodChange,
  calculateVolatility,
  getDistanceFromHigh,
  generateRebasedSeries,
} from '../src/lib/stockUtils.js';
import { generateCompareInsights } from '../src/lib/compareInsights.js';
import { buyStock, sellStock, getPortfolio } from '../src/lib/portfolioStore.js';

console.log('=== STARTING AUTOMATED ACCEPTANCE VERIFICATION ===\n');

// 1. Data Integrity & Stock existence
const tcs = STOCKS.find((s) => s.symbol === 'TCS');
const infy = STOCKS.find((s) => s.symbol === 'INFY');
const wipro = STOCKS.find((s) => s.symbol === 'WIPRO');

if (!tcs || !infy || !wipro) {
  throw new Error('Missing core stocks (TCS, INFY, WIPRO)');
}
console.log('✓ Found core stocks in STOCKS data:', tcs.symbol, infy.symbol, wipro.symbol);

// 2. Rebased Series Verification (Base 100 at t0)
['1W', '1M', '3M'].forEach((range) => {
  const series = generateRebasedSeries([tcs, infy, wipro], range);
  const expectedPoints = range === '1W' ? 7 : range === '1M' ? 30 : 90;
  if (series.length !== expectedPoints) {
    throw new Error(`Expected ${expectedPoints} points for ${range}, got ${series.length}`);
  }

  // First point must be exactly 100.00 for all stocks
  const p0 = series[0];
  if (p0.TCS !== 100 || p0.INFY !== 100 || p0.WIPRO !== 100) {
    throw new Error(`First point must be 100 for all stocks! Got TCS=${p0.TCS}, INFY=${p0.INFY}, WIPRO=${p0.WIPRO}`);
  }

  // Returns at t0 should be 0
  if (p0.TCS_return !== 0 || p0.INFY_return !== 0 || p0.WIPRO_return !== 0) {
    throw new Error(`First point return must be 0! Got TCS_return=${p0.TCS_return}`);
  }

  console.log(`✓ Rebased series for ${range}: ${series.length} points, all start at base 100.00`);
});

// 3. Comparison Metrics & "Best" Calculation Verification
const testGroup = [tcs, infy, wipro];

// Day Change: higher is best
const dayChangeVals = testGroup.map((s) => ({ sym: s.symbol, val: s.changePercent }));
const bestDayChange = dayChangeVals.reduce((best, cur) => (cur.val > best.val ? cur : best));
console.log(`✓ Day Change % best: ${bestDayChange.sym} (${bestDayChange.val}%)`);

// 1M Return: higher is best
const return1mVals = testGroup.map((s) => ({
  sym: s.symbol,
  val: calculatePeriodChange((s.history || []).slice(-30)).changePercent,
}));
const best1m = return1mVals.reduce((best, cur) => (cur.val > best.val ? cur : best));
console.log(`✓ 1M Return % best: ${best1m.sym} (${best1m.val}%)`);

// 3M Return: higher is best
const return3mVals = testGroup.map((s) => ({
  sym: s.symbol,
  val: calculatePeriodChange((s.history || []).slice(-90)).changePercent,
}));
const best3m = return3mVals.reduce((best, cur) => (cur.val > best.val ? cur : best));
console.log(`✓ 3M Return % best: ${best3m.sym} (${best3m.val}%)`);

// Volatility: lower is best
const volVals = testGroup.map((s) => ({
  sym: s.symbol,
  val: calculateVolatility(s.history).annualizedPercent,
}));
const bestVol = volVals.reduce((best, cur) => (cur.val < best.val ? cur : best));
console.log(`✓ Volatility best (lowest): ${bestVol.sym} (~${bestVol.val}%)`);

// P/E Ratio: lower is best
const peVals = testGroup.map((s) => ({ sym: s.symbol, val: s.pe }));
const bestPe = peVals.reduce((best, cur) => (cur.val < best.val ? cur : best));
console.log(`✓ P/E ratio best (lowest): ${bestPe.sym} (${bestPe.val}x)`);

// Distance from 52W High: lower is best
const distHighVals = testGroup.map((s) => ({
  sym: s.symbol,
  val: getDistanceFromHigh(s.price, s.high52),
}));
const bestDistHigh = distHighVals.reduce((best, cur) => (cur.val < best.val ? cur : best));
console.log(`✓ Distance from 52W High best (closest): ${bestDistHigh.sym} (${bestDistHigh.val}%)`);

// 4. Insights Generation Verification
const insights = generateCompareInsights(testGroup);
if (!insights.bullets || insights.bullets.length < 3 || insights.bullets.length > 5) {
  throw new Error(`Insights bullets count invalid: ${insights.bullets?.length}`);
}
console.log(`✓ Insights generated ${insights.bullets.length} bullets:`);
insights.bullets.forEach((b, i) => console.log(`   [${i + 1}] ${b}`));

// Verify bullets reference correct winners
if (!insights.bullets[0].includes(best3m.sym)) {
  throw new Error(`Bullet 1 should reference strongest 3M performer ${best3m.sym}`);
}
if (!insights.bullets[1].includes(bestVol.sym)) {
  throw new Error(`Bullet 2 should reference lowest volatility ${bestVol.sym}`);
}
if (!insights.bullets[2].includes(bestPe.sym)) {
  throw new Error(`Bullet 3 should reference lowest P/E ${bestPe.sym}`);
}
if (!insights.bullets[3].includes(bestDistHigh.sym)) {
  throw new Error(`Bullet 4 should reference closest 52W high ${bestDistHigh.sym}`);
}
console.log('✓ All insights correctly match calculated best metrics!');

// 5. URL & Filter logic simulation
function parseSymbolsParam(rawSymbolsParam) {
  let list = [];
  if (rawSymbolsParam) {
    list = rawSymbolsParam
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => STOCKS.some((stock) => stock.symbol === s));
  }
  return Array.from(new Set(list)).slice(0, 3);
}

// Test /compare?symbols=TCS,INFY
const test1 = parseSymbolsParam('TCS,INFY');
if (test1.length !== 2 || test1[0] !== 'TCS' || test1[1] !== 'INFY') {
  throw new Error('Failed to parse TCS,INFY');
}
console.log('✓ Parsing TCS,INFY succeeded');

// Test /compare?symbols=FAKE,TCS
const test2 = parseSymbolsParam('FAKE,TCS');
if (test2.length !== 1 || test2[0] !== 'TCS') {
  throw new Error('Failed to filter out FAKE symbol');
}
console.log('✓ FAKE symbol filtered out without errors:', test2);

// Test duplicates and max 3
const test3 = parseSymbolsParam('TCS,INFY,TCS,WIPRO,RELIANCE');
if (test3.length !== 3 || test3[0] !== 'TCS' || test3[1] !== 'INFY' || test3[2] !== 'WIPRO') {
  throw new Error('Failed deduplication or max 3 limit');
}
console.log('✓ Deduplication and max 3 limit verified:', test3);

// 6. Paper Trading Sanity Check
const state = getPortfolio();
console.log('✓ Portfolio Store initial cash:', state.cash, 'holdings:', state.holdings.length);
const buyResult = buyStock('TCS', 1);
if (!buyResult.ok) {
  throw new Error('Failed to buy TCS: ' + buyResult.error);
}
console.log('✓ Buy 1 TCS succeeded! Remaining cash:', getPortfolio().cash);
const sellResult = sellStock('TCS', 1);
if (!sellResult.ok) {
  throw new Error('Failed to sell TCS: ' + sellResult.error);
}
console.log('✓ Sell 1 TCS succeeded! Final cash:', getPortfolio().cash);

console.log('\n=== ALL VERIFICATIONS PASSED SUCCESSFULLY ===');
