/**
 * Unit-style self check test suite for Rule-Based Sentiment Analysis
 * Run with: node src/utils/sentiment.selfcheck.js
 */

import { analyzeText } from './sentiment.js';

const TEST_CASES = [
  {
    name: 'Clear Positive: record profit and strong growth',
    text: 'Company reports record profit and strong growth',
    expectedLabel: 'Positive',
    minScore: 0.16,
  },
  {
    name: 'Clear Negative: probe and plunge',
    text: 'Regulator opens probe, shares plunge',
    expectedLabel: 'Negative',
    maxScore: -0.16,
  },
  {
    name: 'Negation Case 1: no decline in demand',
    text: 'No decline in demand reported',
    expectedLabel: 'Positive',
    notNegative: true,
  },
  {
    name: 'Negation Case 2: not facing any penalty',
    text: 'Not facing any penalty in routine inspection',
    expectedLabel: 'Positive',
    notNegative: true,
  },
  {
    name: 'Negation Case 3: without loss',
    text: 'Firm operates without loss in tough macroeconomic environment',
    expectedLabel: 'Positive',
    notNegative: true,
  },
  {
    name: 'Negation Case 4: no longer facing fine',
    text: 'Firm is no longer facing fine from regulatory authority',
    expectedLabel: 'Positive',
    notNegative: true,
  },
  {
    name: 'Neutral Case 1: board meeting announcement',
    text: 'Board announces date for upcoming quarterly meeting',
    expectedLabel: 'Neutral',
    exactScore: 0,
  },
  {
    name: 'Neutral Case 2: governance appointment',
    text: 'Firm appoints new independent director to governance committee',
    expectedLabel: 'Neutral',
    exactScore: 0,
  },
  {
    name: 'Neutral Case 3: routine disclosures',
    text: 'Management schedules annual investor day and files routine disclosure',
    expectedLabel: 'Neutral',
    exactScore: 0,
  },
  {
    name: 'Empty String: no crash',
    text: '',
    expectedLabel: 'Neutral',
    exactScore: 0,
  },
  {
    name: 'Whitespace Only',
    text: '   \n\t  ',
    expectedLabel: 'Neutral',
    exactScore: 0,
  },
  {
    name: 'Gibberish / No keyword hits',
    text: 'xyz abc qwerty 12345 random syllables',
    expectedLabel: 'Neutral',
    exactScore: 0,
  },
  {
    name: 'Strong Positive with Intensifiers',
    text: 'Profits surge to historic high following massive export boom',
    expectedLabel: 'Positive',
    minScore: 0.5,
  },
  {
    name: 'Severe Negative with Multiple Multipliers',
    text: 'Severe supply disruption and debt default trigger steep downgrade',
    expectedLabel: 'Negative',
    maxScore: -0.5,
  },
  {
    name: 'Balanced Mixed Case: equal positive and negative',
    text: 'Quarterly revenue gains completely offset by unexpected loss',
    expectedLabel: 'Neutral',
  },
];

console.log('====================================================');
console.log('🧪 RUNNING SENTIMENT CLASSIFIER SELF-CHECK SUITE');
console.log('====================================================\n');

let passedCount = 0;
let failedCount = 0;

TEST_CASES.forEach((tc, idx) => {
  const result = analyzeText(tc.text);
  let passed = true;
  const reasons = [];

  // Check expected label
  if (tc.expectedLabel && result.label !== tc.expectedLabel) {
    passed = false;
    reasons.push(`Expected label "${tc.expectedLabel}", got "${result.label}"`);
  }

  // Check notNegative condition
  if (tc.notNegative && result.label === 'Negative') {
    passed = false;
    reasons.push(`Must not be Negative (got ${result.label}, score: ${result.score})`);
  }

  // Check minScore
  if (tc.minScore !== undefined && result.score < tc.minScore) {
    passed = false;
    reasons.push(`Expected score >= ${tc.minScore}, got ${result.score}`);
  }

  // Check maxScore
  if (tc.maxScore !== undefined && result.score > tc.maxScore) {
    passed = false;
    reasons.push(`Expected score <= ${tc.maxScore}, got ${result.score}`);
  }

  // Check exactScore
  if (tc.exactScore !== undefined && result.score !== tc.exactScore) {
    passed = false;
    reasons.push(`Expected exact score ${tc.exactScore}, got ${result.score}`);
  }

  if (passed) {
    passedCount++;
    console.log(
      `✅ PASS [${idx + 1}/${TEST_CASES.length}] ${tc.name}\n   Score: ${result.score.toFixed(
        2
      )} | Label: ${result.label} | Conf: ${result.confidence} | Terms: ${result.matchedTerms
        .map((t) => (t.negated ? `NOT(${t.term})` : t.term))
        .join(', ') || 'None'}\n`
    );
  } else {
    failedCount++;
    console.error(
      `❌ FAIL [${idx + 1}/${TEST_CASES.length}] ${tc.name}\n   Reasons: ${reasons.join('; ')}\n   Result: ${JSON.stringify(
        result
      )}\n`
    );
  }
});

console.log('====================================================');
console.log(`Results: ${passedCount} PASSED, ${failedCount} FAILED out of ${TEST_CASES.length} cases.`);
console.log('====================================================');

if (failedCount > 0) {
  process.exit(1);
} else {
  console.log('🎉 ALL SELF-CHECK TESTS PASSED SUCCESSFULLY!\n');
  process.exit(0);
}
