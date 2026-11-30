import { STOCKS, isUsingMarketSnapshot, marketDataMeta } from '../src/data/stocks.js';
import { INDICES } from '../src/data/indices.js';

console.log('=== VERIFY ALL STOCKS & INDICES ===');
console.log(`isUsingMarketSnapshot: ${isUsingMarketSnapshot}`);
console.log(`meta.fetchedAt: ${marketDataMeta.fetchedAt}`);
console.log(`meta.source: ${marketDataMeta.source}`);

console.log('\n--- 16 STOCKS ---');
STOCKS.forEach((s, idx) => {
  console.log(
    `[${idx + 1}/16] ${s.symbol.padEnd(12)} | Price: ₹${String(s.price).padEnd(8)} | PrevClose: ₹${String(s.previousClose).padEnd(8)} | Change: ${String(s.change).padEnd(6)} (${String(s.changePercent)}%) | P/E: ${s.pe} | Hist: ${s.history.length} pts | Source: ${s.dataSource} | isFallback: ${s.isFallback}`
  );
});

console.log('\n--- 4 INDICES ---');
INDICES.forEach((i, idx) => {
  console.log(
    `[${idx + 1}/4]  ${i.name.padEnd(14)} | Value: ${String(i.value).padEnd(8)} | Change: ${String(i.change).padEnd(6)} (${String(i.changePercent)}%) | Hist: ${i.history.length} pts | Source: ${i.dataSource} | isFallback: ${i.isFallback}`
  );
});

const anyStockFallback = STOCKS.some((s) => s.isFallback);
const anyIndexFallback = INDICES.some((i) => i.isFallback);

console.log(`\nAny stock in fallback? ${anyStockFallback}`);
console.log(`Any index in fallback? ${anyIndexFallback}`);
