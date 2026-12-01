/**
 * RULE-BASED SENTIMENT ANALYSIS ENGINE
 * 
 * NOTE: This is a deterministic, lexicon-based keyword scoring system.
 * It is NOT a trained machine learning model or neural network.
 * All sentiment outputs are rule-based approximations derived from a curated financial lexicon.
 * 
 * Scoring Thresholds:
 *   score >  0.15  => "Positive"
 *   score < -0.15  => "Negative"
 *   otherwise      => "Neutral"
 */

// 1. Positive lexicon with weights (Weight 2 = Strong, Weight 1 = Moderate)
export const POSITIVE_TERMS = {
  // Weight 2: High conviction positive terms
  surge: 2,
  surges: 2,
  surged: 2,
  surging: 2,
  record: 2,
  records: 2,
  beats: 2,
  beating: 2,
  beat: 2,
  breakthrough: 2,
  breakthroughs: 2,
  stellar: 2,
  outstanding: 2,
  robust: 2,
  outperform: 2,
  outperforms: 2,
  outperformed: 2,
  boom: 2,
  booming: 2,
  boomed: 2,
  blockbuster: 2,
  milestone: 2,
  milestones: 2,
  landmark: 2,

  // Weight 1: Standard positive terms
  growth: 1,
  growing: 1,
  grows: 1,
  profit: 1,
  profits: 1,
  profitable: 1,
  profitability: 1,
  upgrade: 1,
  upgrades: 1,
  upgraded: 1,
  upgrading: 1,
  wins: 1,
  win: 1,
  winning: 1,
  won: 1,
  expands: 1,
  expand: 1,
  expanded: 1,
  expanding: 1,
  expansion: 1,
  gains: 1,
  gain: 1,
  gained: 1,
  gaining: 1,
  rise: 1,
  rises: 1,
  rising: 1,
  rose: 1,
  boost: 1,
  boosts: 1,
  boosted: 1,
  boosting: 1,
  rally: 1,
  rallies: 1,
  rallied: 1,
  exceeds: 1,
  exceeded: 1,
  exceeding: 1,
  strong: 1,
  stronger: 1,
  strongest: 1,
  jump: 1,
  jumps: 1,
  jumped: 1,
  jumping: 1,
  recovery: 1,
  recovers: 1,
  recovered: 1,
  recovering: 1,
  dividend: 1,
  dividends: 1,
  optimism: 1,
  optimistic: 1,
  contract: 1,
  contracts: 1,
  partnership: 1,
  partnerships: 1,
  partner: 1,
  partners: 1,
  innovative: 1,
  innovation: 1,
  secures: 1,
  secure: 1,
  secured: 1,
  securing: 1,
  bullish: 1,
  upbeat: 1,
  rebound: 1,
  rebounds: 1,
  rebounded: 1,
  traction: 1,
  resilient: 1,
  resilience: 1,
  healthy: 1,
  lead: 1,
  leads: 1,
  leading: 1,
  leader: 1,
  momentum: 1,
  relief: 1,
  nod: 1,
  steady: 1,
};

// 2. Negative lexicon with weights (Weight 2 = Strong, Weight 1 = Moderate)
export const NEGATIVE_TERMS = {
  // Weight 2: High severity negative terms
  plunge: 2,
  plunges: 2,
  plunged: 2,
  plunging: 2,
  crash: 2,
  crashes: 2,
  crashed: 2,
  crashing: 2,
  probe: 2,
  probes: 2,
  probed: 2,
  probing: 2,
  fraud: 2,
  frauds: 2,
  fraudulent: 2,
  penalty: 2,
  penalties: 2,
  collapse: 2,
  collapses: 2,
  collapsed: 2,
  collapsing: 2,
  scandal: 2,
  scandals: 2,
  default: 2,
  defaults: 2,
  defaulted: 2,
  defaulting: 2,
  bankrupt: 2,
  bankruptcy: 2,
  catastrophe: 2,
  catastrophic: 2,
  violation: 2,
  violations: 2,

  // Weight 1: Standard negative terms
  downgrade: 1,
  downgrades: 1,
  downgraded: 1,
  downgrading: 1,
  loss: 1,
  losses: 1,
  drop: 1,
  drops: 1,
  dropped: 1,
  dropping: 1,
  decline: 1,
  declines: 1,
  declined: 1,
  declining: 1,
  fall: 1,
  falls: 1,
  fell: 1,
  falling: 1,
  slump: 1,
  slumps: 1,
  slumped: 1,
  slumping: 1,
  miss: 1,
  misses: 1,
  missed: 1,
  missing: 1,
  cuts: 1,
  cut: 1,
  cutting: 1,
  recall: 1,
  recalls: 1,
  recalled: 1,
  recalling: 1,
  warning: 1,
  warns: 1,
  warned: 1,
  disruption: 1,
  disruptions: 1,
  disrupted: 1,
  disrupt: 1,
  lawsuit: 1,
  lawsuits: 1,
  litigation: 1,
  fine: 1,
  fines: 1,
  fined: 1,
  deficit: 1,
  deficits: 1,
  scrutiny: 1,
  slowdown: 1,
  slows: 1,
  slowed: 1,
  slowing: 1,
  hurt: 1,
  hurts: 1,
  hurting: 1,
  risk: 1,
  risks: 1,
  risky: 1,
  debt: 1,
  debts: 1,
  weak: 1,
  weaker: 1,
  weakest: 1,
  weakness: 1,
  dispute: 1,
  disputes: 1,
  disputed: 1,
  turmoil: 1,
  bearish: 1,
  pessimistic: 1,
  underperform: 1,
  underperformed: 1,
  underperforms: 1,
  headwind: 1,
  headwinds: 1,
  breach: 1,
  breaches: 1,
  breached: 1,
  sanction: 1,
  sanctions: 1,
  sanctioned: 1,
  delay: 1,
  delays: 1,
  delayed: 1,
  inflation: 1,
  squeeze: 1,
  squeezed: 1,
  bottleneck: 1,
  bottlenecks: 1,
  pressure: 1,
  pressures: 1,
};

// 3. Negators (1-word or 2-word prefixes that flip term polarity)
export const NEGATORS = new Set([
  'no',
  'not',
  'never',
  'without',
  'neither',
  'nor',
  'hardly',
  'scarcely',
]);

export const TWO_WORD_NEGATORS = new Set([
  'fails to',
  'failed to',
  'failing to',
  'no longer',
]);

// 4. Intensifiers (multiplier = 1.5)
export const INTENSIFIERS = new Set([
  'sharply',
  'massive',
  'heavily',
  'steeply',
  'significantly',
  'substantially',
  'dramatically',
  'historic',
  'historically',
]);

/**
 * Normalises input text into cleanly tokenized words
 * @param {string} text
 * @returns {string[]}
 */
export function tokenizeText(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ') // Strip punctuation except internal hyphens
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

/**
 * Analyzes a single string headline or text excerpt.
 * Pure, deterministic function.
 * @param {string} text
 * @returns {{
 *   score: number,
 *   label: 'Positive' | 'Neutral' | 'Negative',
 *   confidence: 'Low' | 'Medium' | 'High',
 *   matchedTerms: Array<{ term: string, polarity: number, weight: number, negated: boolean, intensifier: boolean }>
 * }}
 */
export function analyzeText(text) {
  if (!text || typeof text !== 'string' || text.trim() === '') {
    return {
      score: 0,
      label: 'Neutral',
      confidence: 'Low',
      matchedTerms: [],
    };
  }

  const tokens = tokenizeText(text);
  if (tokens.length === 0) {
    return {
      score: 0,
      label: 'Neutral',
      confidence: 'Low',
      matchedTerms: [],
    };
  }

  const matchedTerms = [];
  let netScore = 0;

  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i];

    // Check if word exists in positive or negative lexicons
    let basePolarity = 0;
    let weight = 0;

    if (POSITIVE_TERMS[word] !== undefined) {
      basePolarity = 1;
      weight = POSITIVE_TERMS[word];
    } else if (NEGATIVE_TERMS[word] !== undefined) {
      basePolarity = -1;
      weight = NEGATIVE_TERMS[word];
    }

    if (basePolarity === 0) {
      continue;
    }

    // Check for negation within previous 2 words
    let isNegated = false;

    // Check 1 word prior
    if (i > 0 && NEGATORS.has(tokens[i - 1])) {
      isNegated = true;
    }

    // Check 2 words prior (e.g. "no decline", "not facing penalty")
    if (!isNegated && i > 1 && NEGATORS.has(tokens[i - 2])) {
      isNegated = true;
    }

    // Check 3 words prior with intervening filler words (e.g. "not facing any penalty")
    if (!isNegated && i > 2 && NEGATORS.has(tokens[i - 3])) {
      isNegated = true;
    }

    // Check 2-word negators (e.g. "fails to", "no longer")
    if (!isNegated && i > 1) {
      const twoWordPrior = `${tokens[i - 2]} ${tokens[i - 1]}`;
      if (TWO_WORD_NEGATORS.has(twoWordPrior)) {
        isNegated = true;
      }
    }
    if (!isNegated && i > 2) {
      const twoWordPrior = `${tokens[i - 3]} ${tokens[i - 2]}`;
      if (TWO_WORD_NEGATORS.has(twoWordPrior)) {
        isNegated = true;
      }
    }

    // Check for intensifier in previous 2 words
    let hasIntensifier = false;
    if (i > 0 && INTENSIFIERS.has(tokens[i - 1])) {
      hasIntensifier = true;
    } else if (i > 1 && INTENSIFIERS.has(tokens[i - 2])) {
      hasIntensifier = true;
    }

    const multiplier = hasIntensifier ? 1.5 : 1.0;
    const finalPolarity = isNegated ? -basePolarity : basePolarity;
    const termContribution = finalPolarity * weight * multiplier;

    netScore += termContribution;

    matchedTerms.push({
      term: word,
      polarity: finalPolarity,
      basePolarity,
      weight,
      negated: isNegated,
      intensified: hasIntensifier,
    });
  }

  if (matchedTerms.length === 0) {
    return {
      score: 0,
      label: 'Neutral',
      confidence: 'Low',
      matchedTerms: [],
    };
  }

  // Smooth normalized score saturation:
  // Dampen score by count and scale offset so it is bounded smoothly in [-1, 1]
  const scaleDenominator = Math.max(Math.abs(netScore), matchedTerms.length) + 1.5;
  const rawScore = netScore / scaleDenominator;
  const clampedScore = Math.max(-1, Math.min(1, Math.round(rawScore * 100) / 100));

  // Determine Sentiment Label based on strict documented thresholds:
  // > 0.15 = Positive, < -0.15 = Negative, otherwise Neutral
  let label = 'Neutral';
  if (clampedScore > 0.15) {
    label = 'Positive';
  } else if (clampedScore < -0.15) {
    label = 'Negative';
  }

  // Derive Confidence Label (derived from absolute score and number of keyword matches, NOT a probability)
  const absScore = Math.abs(clampedScore);
  const matchCount = matchedTerms.length;

  let confidence = 'Low';
  if (matchCount >= 3 || (matchCount >= 2 && absScore >= 0.35)) {
    confidence = 'High';
  } else if (matchCount >= 1 && absScore >= 0.25) {
    confidence = 'Medium';
  }

  return {
    score: clampedScore,
    label,
    confidence,
    matchedTerms,
  };
}

/**
 * Runs rule-based sentiment analysis over an array of news items
 * @param {Array<object>} newsItems
 * @returns {Array<object>} Enriched news items with sentiment analysis
 */
export function analyzeAll(newsItems = []) {
  if (!Array.isArray(newsItems)) return [];
  return newsItems.map((item) => {
    const analysis = analyzeText(item.headline);
    return {
      ...item,
      sentiment: analysis,
    };
  });
}

/**
 * Summarizes analyzed news items per stock symbol across the 16-stock universe
 * @param {Array<object>} analyzedItems
 * @returns {Array<object>} Per-stock sentiment aggregation
 */
export function summarizeBySymbol(analyzedItems = []) {
  const stockMap = {};

  analyzedItems.forEach((item) => {
    const symbols = Array.isArray(item.symbols) ? item.symbols : [];
    symbols.forEach((sym) => {
      const upper = sym.toUpperCase();
      if (!stockMap[upper]) {
        stockMap[upper] = {
          symbol: upper,
          headlines: [],
          scores: [],
          positiveCount: 0,
          neutralCount: 0,
          negativeCount: 0,
        };
      }

      stockMap[upper].headlines.push(item);
      stockMap[upper].scores.push(item.sentiment.score);

      if (item.sentiment.label === 'Positive') {
        stockMap[upper].positiveCount += 1;
      } else if (item.sentiment.label === 'Negative') {
        stockMap[upper].negativeCount += 1;
      } else {
        stockMap[upper].neutralCount += 1;
      }
    });
  });

  return Object.values(stockMap).map((stock) => {
    const count = stock.headlines.length;
    const avgScore =
      count > 0
        ? Math.round((stock.scores.reduce((a, b) => a + b, 0) / count) * 100) / 100
        : 0;

    let overallLabel = 'Neutral';
    if (avgScore > 0.15) {
      overallLabel = 'Positive';
    } else if (avgScore < -0.15) {
      overallLabel = 'Negative';
    }

    return {
      symbol: stock.symbol,
      count,
      positiveCount: stock.positiveCount,
      neutralCount: stock.neutralCount,
      negativeCount: stock.negativeCount,
      averageScore: avgScore,
      overallLabel,
      recentHeadlines: stock.headlines.slice(0, 3),
    };
  });
}

/**
 * Calculates aggregate market mood score and distribution across all analyzed headlines
 * @param {Array<object>} analyzedItems
 * @returns {{
 *   overallScore: number,
 *   label: 'Positive' | 'Neutral' | 'Negative',
 *   positiveCount: number,
 *   neutralCount: number,
 *   negativeCount: number,
 *   totalCount: number,
 *   summaryText: string
 * }}
 */
export function marketMood(analyzedItems = []) {
  const totalCount = analyzedItems.length;
  if (totalCount === 0) {
    return {
      overallScore: 0,
      label: 'Neutral',
      positiveCount: 0,
      neutralCount: 0,
      negativeCount: 0,
      totalCount: 0,
      summaryText: 'No sample headlines available to analyze.',
    };
  }

  let positiveCount = 0;
  let neutralCount = 0;
  let negativeCount = 0;
  let sumScore = 0;

  analyzedItems.forEach((item) => {
    const score = item.sentiment ? item.sentiment.score : 0;
    const label = item.sentiment ? item.sentiment.label : 'Neutral';

    sumScore += score;
    if (label === 'Positive') positiveCount += 1;
    else if (label === 'Negative') negativeCount += 1;
    else neutralCount += 1;
  });

  const overallScore = Math.round((sumScore / totalCount) * 100) / 100;

  let label = 'Neutral';
  if (overallScore > 0.15) {
    label = 'Positive';
  } else if (overallScore < -0.15) {
    label = 'Negative';
  }

  let leanWord = 'balanced';
  if (positiveCount > negativeCount && positiveCount >= neutralCount) {
    leanWord = 'lean positive';
  } else if (negativeCount > positiveCount && negativeCount >= neutralCount) {
    leanWord = 'lean negative';
  } else if (neutralCount > positiveCount && neutralCount > negativeCount) {
    leanWord = 'remain predominantly neutral';
  }

  const summaryText = `Sample headlines ${leanWord}: ${positiveCount} positive, ${neutralCount} neutral, ${negativeCount} negative.`;

  return {
    overallScore,
    label,
    positiveCount,
    neutralCount,
    negativeCount,
    totalCount,
    summaryText,
  };
}

export default {
  analyzeText,
  analyzeAll,
  summarizeBySymbol,
  marketMood,
  POSITIVE_TERMS,
  NEGATIVE_TERMS,
  NEGATORS,
  INTENSIFIERS,
};
