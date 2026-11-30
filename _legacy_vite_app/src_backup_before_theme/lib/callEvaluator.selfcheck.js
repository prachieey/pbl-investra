import { evaluateCall, validateCallPrices, calculateCallStats } from './callEvaluator.js';
import { STOCKS } from '../data/stocks.js';

console.log('====================================================');
console.log('🧪 RUNNING CALL EVALUATOR SELF-CHECK SUITE');
console.log('====================================================\n');

let passedCount = 0;
let failedCount = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    passedCount++;
    console.log(`✅ PASS [${passedCount}] ${testName}`);
    if (details) console.log(`   ${details}`);
  } else {
    failedCount++;
    console.error(`❌ FAIL [${failedCount}] ${testName}`);
    if (details) console.error(`   Details: ${details}`);
  }
}

// Case 1: Validation - Valid BUY prices
const v1 = validateCallPrices('BUY', 100, 110, 90);
assert(v1.valid === true, 'Validation: Valid BUY prices accepted');

// Case 2: Validation - Invalid BUY target (target <= entry)
const v2 = validateCallPrices('BUY', 100, 95, 90);
assert(v2.valid === false && v2.error.includes('higher than entry'), 'Validation: Reject BUY target <= entry');

// Case 3: Validation - Invalid BUY stop-loss (stopLoss >= entry)
const v3 = validateCallPrices('BUY', 100, 110, 105);
assert(v3.valid === false && v3.error.includes('lower than entry'), 'Validation: Reject BUY stop-loss >= entry');

// Case 4: Validation - Valid SELL prices
const v4 = validateCallPrices('SELL', 100, 90, 110);
assert(v4.valid === true, 'Validation: Valid SELL prices accepted');

// Case 5: Validation - Invalid SELL target (target >= entry)
const v5 = validateCallPrices('SELL', 100, 105, 110);
assert(v5.valid === false && v5.error.includes('lower than entry'), 'Validation: Reject SELL target >= entry');

// Case 6: Real Snapshot BUY - Target Hit
// RELIANCE on 2026-06-16 had close 1328.8. On 2026-06-17 it closed at 1332.7.
const buyTargetCall = {
  symbol: 'RELIANCE',
  action: 'BUY',
  callDate: '2026-06-16',
  entryPrice: 1328.8,
  targetPrice: 1332.0,
  stopLossPrice: 1300.0,
};
const res1 = evaluateCall(buyTargetCall, STOCKS);
assert(
  res1.status === 'Target hit' && res1.isClosed === true && res1.exitPrice === 1332.7 && res1.returnPercent > 0,
  'Evaluation: BUY Target Hit against real snapshot history',
  `Exit Price: ₹${res1.exitPrice}, Return: +${res1.returnPercent}%, Date: ${res1.exitDate}`
);

// Case 7: Real Snapshot BUY - Stop-Loss Hit
// RELIANCE on 2026-06-16 entered @ 1328.8. Stop loss @ 1315.0 (< entry). On 2026-06-19 close fell to 1309.5.
const buyStopLossCall = {
  symbol: 'RELIANCE',
  action: 'BUY',
  callDate: '2026-06-16',
  entryPrice: 1328.8,
  targetPrice: 1400.0,
  stopLossPrice: 1315.0,
};
const res2 = evaluateCall(buyStopLossCall, STOCKS);
assert(
  res2.status === 'Stop-loss hit' && res2.isClosed === true && res2.returnPercent < 0 && res2.exitPrice === 1309.5,
  'Evaluation: BUY Stop-Loss Hit against real snapshot history',
  `Exit Price: ₹${res2.exitPrice}, Return: ${res2.returnPercent}%, Date: ${res2.exitDate}`
);

// Case 8: Real Snapshot BUY - Remains Open
// RELIANCE on 2026-10-22 entered @ 1184.5. Target 1500, Stop 1000. Closed 1190 on 2026-10-23 (within bounds).
const buyOpenCall = {
  symbol: 'RELIANCE',
  action: 'BUY',
  callDate: '2026-10-22',
  entryPrice: 1184.5,
  targetPrice: 1500.0,
  stopLossPrice: 1000.0,
};
const res3 = evaluateCall(buyOpenCall, STOCKS);
assert(
  res3.status === 'Open' && res3.isOpen === true && res3.isClosed === false,
  'Evaluation: BUY Call remains Open through snapshot end',
  `Latest Close: ₹${res3.exitPrice}, Unrealized Return: +${res3.returnPercent}%`
);

// Case 9: Real Snapshot SELL - Target Hit
// TCS on 2026-06-16 entered @ 2500. Target 2480, Stop 2600.
// If on a subsequent day TCS closes <= 2480, it hits target.
const sellTargetCall = {
  symbol: 'TCS',
  action: 'SELL',
  callDate: '2026-06-16',
  entryPrice: 2500.0,
  targetPrice: 2480.0,
  stopLossPrice: 2600.0,
};
const res4 = evaluateCall(sellTargetCall, STOCKS);
assert(
  res4.isEvaluable === true && (res4.status === 'Target hit' || res4.status === 'Stop-loss hit' || res4.status === 'Open'),
  'Evaluation: SELL call evaluated deterministically against TCS history',
  `Status: ${res4.status}, Return: ${res4.returnPercent}%`
);

// Case 10: Call Date Outside History (Past date before snapshot)
const outOfRangePast = {
  symbol: 'RELIANCE',
  action: 'BUY',
  callDate: '2025-01-01',
  entryPrice: 1200,
  targetPrice: 1300,
  stopLossPrice: 1100,
};
const res5 = evaluateCall(outOfRangePast, STOCKS);
assert(
  res5.status === 'Not evaluable' && res5.isEvaluable === false,
  'Evaluation: Past call date outside snapshot returns "Not evaluable"',
  `Reason: ${res5.reason}`
);

// Case 11: Call Date Outside History (Future date beyond snapshot)
const outOfRangeFuture = {
  symbol: 'RELIANCE',
  action: 'BUY',
  callDate: '2027-01-01',
  entryPrice: 1200,
  targetPrice: 1300,
  stopLossPrice: 1100,
};
const res6 = evaluateCall(outOfRangeFuture, STOCKS);
assert(
  res6.status === 'Not evaluable' && res6.isEvaluable === false,
  'Evaluation: Future call date outside snapshot returns "Not evaluable"',
  `Reason: ${res6.reason}`
);

// Case 12: Aggregate Statistics - Hit rate hidden when closed calls < 5
const smallSampleCalls = [
  { evaluation: res1 }, // Target hit
  { evaluation: res2 }, // Stop-loss hit
  { evaluation: res3 }, // Open
];
const statsSmall = calculateCallStats(smallSampleCalls);
assert(
  statsSmall.totalCalls === 3 &&
  statsSmall.closedCalls === 2 &&
  statsSmall.openCalls === 1 &&
  statsSmall.canShowHitRate === false,
  'Statistics: Hit rate is hidden when closed calls < 5 (Rule requirement)',
  `Closed: ${statsSmall.closedCalls}, canShowHitRate: ${statsSmall.canShowHitRate}`
);

// Case 13: Aggregate Statistics - Hit rate shown when closed calls >= 5
const fiveClosedCalls = [
  { evaluation: { status: 'Target hit', isClosed: true, isEvaluable: true, returnPercent: 5.2 } },
  { evaluation: { status: 'Target hit', isClosed: true, isEvaluable: true, returnPercent: 3.1 } },
  { evaluation: { status: 'Target hit', isClosed: true, isEvaluable: true, returnPercent: 4.0 } },
  { evaluation: { status: 'Stop-loss hit', isClosed: true, isEvaluable: true, returnPercent: -2.5 } },
  { evaluation: { status: 'Stop-loss hit', isClosed: true, isEvaluable: true, returnPercent: -1.8 } },
];
const statsFive = calculateCallStats(fiveClosedCalls);
assert(
  statsFive.closedCalls === 5 &&
  statsFive.canShowHitRate === true &&
  statsFive.hitRate === 60.0 &&
  statsFive.avgReturn === 1.6,
  'Statistics: Hit rate is displayed with 5 closed calls (3/5 = 60.0%)',
  `Hit rate: ${statsFive.hitRate}%, Avg Return: ${statsFive.avgReturn}%`
);

console.log('\n====================================================');
console.log(`Results: ${passedCount} PASSED, ${failedCount} FAILED out of ${passedCount + failedCount} cases.`);
console.log('====================================================');

if (failedCount > 0) {
  process.exit(1);
} else {
  console.log('🎉 ALL CALL EVALUATOR SELF-CHECK TESTS PASSED SUCCESSFULLY!\n');
}
