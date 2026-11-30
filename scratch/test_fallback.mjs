import fs from 'fs';
import path from 'path';

const snapshotPath = path.resolve('src/data/marketSnapshot.json');
const backupPath = path.resolve('src/data/marketSnapshot.json.bak');

console.log('--- TESTING SNAPSHOT FALLBACK ---');

// 1. Rename to .bak
fs.renameSync(snapshotPath, backupPath);
console.log('Renamed marketSnapshot.json -> marketSnapshot.json.bak');

try {
  // Clear node require/import cache by dynamic import with cachebuster
  const { STOCKS, marketDataMeta, isUsingMarketSnapshot } = await import(`../src/data/stocks.js?bust=${Date.now()}`);
  const { INDICES, isUsingIndexSnapshot } = await import(`../src/data/indices.js?bust=${Date.now()}`);
  
  console.log('Fallback metadata loaded:', marketDataMeta);
  console.log(`Stocks count: ${STOCKS.length}`);
  console.log(`Indices count: ${INDICES.length}`);
  console.log(`isUsingMarketSnapshot: ${isUsingMarketSnapshot}`);
  console.log(`isUsingIndexSnapshot: ${isUsingIndexSnapshot}`);
  
  const allFallbackStocks = STOCKS.every((s) => s.isFallback === true && s.dataSource === 'fallback');
  const allFallbackIndices = INDICES.every((i) => i.isFallback === true && i.dataSource === 'fallback');
  
  console.log(`All stocks have fallback flags: ${allFallbackStocks}`);
  console.log(`All indices have fallback flags: ${allFallbackIndices}`);
  console.log(`Sample fallback stock [RELIANCE]: price = ₹${STOCKS[0].price}, source = ${STOCKS[0].dataSource}`);

  if (!allFallbackStocks || !allFallbackIndices) {
    throw new Error('Fallback failed: some items did not have fallback flags');
  }
  console.log('✅ Fallback test passed with 100% simulated fallback badges & no crash!');
} finally {
  // Restore
  fs.renameSync(backupPath, snapshotPath);
  console.log('Restored marketSnapshot.json.bak -> marketSnapshot.json');
}

// Verify restored state
const { STOCKS: restoredStocks, isUsingMarketSnapshot: restoredSnap } = await import(`../src/data/stocks.js?bust=${Date.now() + 1}`);
console.log(`Restored stocks snapshot check: ${restoredStocks[0].symbol} source = ${restoredStocks[0].dataSource}, isFallback = ${restoredStocks[0].isFallback}, isUsingSnapshot = ${restoredSnap}`);
if (restoredStocks[0].isFallback !== false) {
  throw new Error('Failed to restore real snapshot data');
}
console.log('✅ Restoration test passed!');
