/**
 * CREDIBILITY SCORING ENGINE SELF-CHECK SUITE
 * Run with: node src/utils/credibility.selfcheck.js
 */

import {
  computeFinfluencerStats,
  getAllFinfluencersWithStats,
  PENALTY_VALUES,
} from './credibility.js';

let passed = 0;
let failed = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    passed++;
    console.log(`✅ PASS [${passed + failed}] ${testName}`);
  } else {
    failed++;
    console.error(`❌ FAIL [${passed + failed}] ${testName} ${details ? '— ' + details : ''}`);
  }
}

console.log('====================================================');
console.log('🧪 RUNNING CREDIBILITY SCORING SELF-CHECK SUITE');
console.log('====================================================\n');

// TEST 1: Score Bounds (0 - 100)
const worstProfile = {
  id: 'worst-case',
  name: 'Worst Case',
  claimsGuaranteedReturns: true,
  disclosesPaidPromotions: false,
  yearsActive: 0,
};
const heavyLossCalls = [
  { returnPercent: -30, stopLoss: null, holdingDays: 10, outcome: 'Closed in loss' },
  { returnPercent: -25, stopLoss: null, holdingDays: 10, outcome: 'Closed in loss' },
];
const worstStats = computeFinfluencerStats(worstProfile, heavyLossCalls);
assert(
  worstStats.credibilityScore >= 0 && worstStats.credibilityScore <= 100,
  'Score Bounds: Extreme penalty clamps to >= 0',
  `Got score: ${worstStats.credibilityScore}`
);
assert(
  worstStats.credibilityScore === 0,
  'Score Bounds: Heavy losses and penalties correctly floor at 0',
  `Got score: ${worstStats.credibilityScore}`
);

// TEST 2: Guaranteed Returns Penalty (-20 applied)
const baseCleanProfile = {
  id: 'clean',
  name: 'Clean Profile',
  claimsGuaranteedReturns: false,
  disclosesPaidPromotions: true,
  registeredAdvisorClaim: 'Claims SEBI registration',
  yearsActive: 5,
};
const standardCalls = Array.from({ length: 12 }, (_, i) => ({
  returnPercent: i % 2 === 0 ? 8 : -4,
  stopLoss: 100,
  holdingDays: 15,
  outcome: i % 2 === 0 ? 'Target hit' : 'Stop-loss hit',
}));
const cleanStats = computeFinfluencerStats(baseCleanProfile, standardCalls);

const guaranteedProfile = { ...baseCleanProfile, claimsGuaranteedReturns: true };
const guaranteedStats = computeFinfluencerStats(guaranteedProfile, standardCalls);
const penaltyDiff = cleanStats.credibilityScore - guaranteedStats.credibilityScore;
assert(
  penaltyDiff === 20,
  'Penalty Application: Guaranteed returns deducts exactly 20 points',
  `Difference was: ${penaltyDiff}`
);
assert(
  guaranteedStats.warningFlags.some((f) => f.includes('guaranteed returns')),
  'Penalty Flag: Guaranteed returns warning flag is present'
);

// TEST 3: Undisclosed Promotions Penalty (-10 applied)
const undisclosedProfile = { ...baseCleanProfile, disclosesPaidPromotions: false };
const undisclosedStats = computeFinfluencerStats(undisclosedProfile, standardCalls);
// Clean profile gets +10 for transparency and no -10 penalty.
// Undisclosed gets 0 for promo transparency + (-10) penalty = 20 pts diff.
assert(
  undisclosedStats.breakdown.penalties.some((p) => p.penalty === PENALTY_VALUES.undisclosedPromotions),
  'Penalty Application: Undisclosed paid promotions penalty is recorded as -10',
  `Penalties: ${JSON.stringify(undisclosedStats.breakdown.penalties)}`
);
assert(
  undisclosedStats.warningFlags.some((f) => f.includes('commercial brand sponsors') || f.includes('promotions')),
  'Penalty Flag: Undisclosed promotions warning flag is present'
);

// TEST 4: Hit Rate Math on Tiny Fixture (3 wins out of 4 = 75.0%)
const tinyFixtureCalls = [
  { returnPercent: 5.2, stopLoss: 100, holdingDays: 5, outcome: 'Target hit' },
  { returnPercent: 3.1, stopLoss: 100, holdingDays: 5, outcome: 'Closed in profit' },
  { returnPercent: 8.0, stopLoss: 100, holdingDays: 5, outcome: 'Target hit' },
  { returnPercent: -4.5, stopLoss: 100, holdingDays: 5, outcome: 'Stop-loss hit' },
];
const tinyStats = computeFinfluencerStats(baseCleanProfile, tinyFixtureCalls);
assert(
  tinyStats.hitRate === 75.0,
  'Hit Rate Math: 3 wins out of 4 calls equals 75.0%',
  `Got: ${tinyStats.hitRate}%`
);
assert(
  tinyStats.winsCount === 3 && tinyStats.lossesCount === 1,
  'Hit Rate Counts: winsCount is 3, lossesCount is 1'
);

// TEST 5: Empty Calls Handled Gracefully
const emptyStats = computeFinfluencerStats(baseCleanProfile, []);
assert(
  emptyStats.totalCalls === 0 && emptyStats.hitRate === 0 && !isNaN(emptyStats.credibilityScore),
  'Empty Calls Resilience: 0 calls produces 0% hit rate and valid integer score without NaN',
  `Got: score=${emptyStats.credibilityScore}, hitRate=${emptyStats.hitRate}`
);

// TEST 6: Average Return and Median Return Math
const knownReturnsCalls = [
  { returnPercent: 10, stopLoss: 100, holdingDays: 5, outcome: 'Target hit' },
  { returnPercent: 2, stopLoss: 100, holdingDays: 5, outcome: 'Closed in profit' },
  { returnPercent: 6, stopLoss: 100, holdingDays: 5, outcome: 'Closed in profit' },
  { returnPercent: -2, stopLoss: 100, holdingDays: 5, outcome: 'Stop-loss hit' },
];
// Sum = 16, avg = 4.0; sorted = [-2, 2, 6, 10], median = (2+6)/2 = 4.0
const knownStats = computeFinfluencerStats(baseCleanProfile, knownReturnsCalls);
assert(
  knownStats.avgReturn === 4.0,
  'Average Return Math: [10, 2, 6, -2] equals avg 4.0%',
  `Got: ${knownStats.avgReturn}%`
);
assert(
  knownStats.medianReturn === 4.0,
  'Median Return Math: [10, 2, 6, -2] equals median 4.0%',
  `Got: ${knownStats.medianReturn}%`
);

// TEST 7: Risk Discipline Math
const partialStopLossCalls = [
  { returnPercent: 5, stopLoss: 100, holdingDays: 5, outcome: 'Target hit' },
  { returnPercent: 3, stopLoss: null, holdingDays: 5, outcome: 'Closed in profit' },
  { returnPercent: -2, stopLoss: 95, holdingDays: 5, outcome: 'Stop-loss hit' },
  { returnPercent: -6, stopLoss: null, holdingDays: 5, outcome: 'Closed in loss' },
];
const riskStats = computeFinfluencerStats(baseCleanProfile, partialStopLossCalls);
assert(
  riskStats.riskDiscipline === 50.0,
  'Risk Discipline Math: 2 calls with stopLoss out of 4 equals 50.0%',
  `Got: ${riskStats.riskDiscipline}%`
);

// TEST 8: Categorical Labels (Strong, Mixed, Weak)
const highGradeProfile = { ...baseCleanProfile, yearsActive: 6 };
const perfectCalls = Array.from({ length: 12 }, () => ({
  returnPercent: 12,
  stopLoss: 100,
  holdingDays: 20,
  outcome: 'Target hit',
}));
const strongStats = computeFinfluencerStats(highGradeProfile, perfectCalls);
assert(
  strongStats.credibilityScore >= 75 && strongStats.label === 'Strong signals',
  'Label Assignment: Score >= 75 maps to "Strong signals"',
  `Score: ${strongStats.credibilityScore}, Label: ${strongStats.label}`
);

const mixedProfile = {
  ...baseCleanProfile,
  disclosesPaidPromotions: true,
  yearsActive: 2,
};
const mixedCalls = Array.from({ length: 10 }, (_, i) => ({
  returnPercent: i < 5 ? 4 : -3,
  stopLoss: i < 6 ? 100 : null,
  holdingDays: 10,
  outcome: i < 5 ? 'Target hit' : 'Closed in loss',
}));
const mixedStats = computeFinfluencerStats(mixedProfile, mixedCalls);

assert(
  mixedStats.credibilityScore >= 50 && mixedStats.credibilityScore < 75 && mixedStats.label === 'Mixed signals',
  'Label Assignment: Moderate performance maps to "Mixed signals"',
  `Score: ${mixedStats.credibilityScore}, Label: ${mixedStats.label}`
);

assert(
  worstStats.label === 'Weak signals',
  'Label Assignment: Poor performance maps to "Weak signals"',
  `Score: ${worstStats.credibilityScore}, Label: ${worstStats.label}`
);

// TEST 9: Preloaded Fictional Dataset Audit
const allFinfluencers = getAllFinfluencersWithStats();
assert(
  allFinfluencers.length === 8,
  'Dataset Integrity: Exactly 8 fictional finfluencers loaded',
  `Got: ${allFinfluencers.length}`
);
const allScoresValid = allFinfluencers.every(
  (f) => typeof f.credibilityScore === 'number' && f.credibilityScore >= 0 && f.credibilityScore <= 100
);
assert(
  allScoresValid,
  'Dataset Scores: All 8 finfluencers have valid scores in range [0, 100]'
);

// TEST 10: Followers ≠ Credibility Demonstration
const vikram = allFinfluencers.find((f) => f.profile.id === 'viral-vikram');
const aarav = allFinfluencers.find((f) => f.profile.id === 'aarav-trades');
assert(
  vikram.profile.followers > aarav.profile.followers && vikram.credibilityScore < aarav.credibilityScore,
  'Followers ≠ Credibility: Vikram has highest followers (1.25M) but far lower credibility than Aarav',
  `Vikram followers: ${vikram.profile.followers}, Score: ${vikram.credibilityScore} vs Aarav followers: ${aarav.profile.followers}, Score: ${aarav.credibilityScore}`
);

console.log('\n====================================================');
console.log(`Results: ${passed} PASSED, ${failed} FAILED out of ${passed + failed} checks.`);
console.log('====================================================');

if (failed > 0) {
  process.exit(1);
} else {
  console.log('🎉 ALL CREDIBILITY SELF-CHECKS PASSED SUCCESSFULLY!\n');
}
