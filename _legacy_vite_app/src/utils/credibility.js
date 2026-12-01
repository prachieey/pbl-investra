/**
 * CREDIBILITY SCORING ENGINE (Rule-Based Heuristic)
 *
 * NOTE: This is a transparent, deterministic rule-based scoring formula
 * designed for educational demo purposes. It is NOT a trained machine learning model,
 * NOT a neural network, and NOT a real-world financial audit of any person.
 *
 * WEIGHTS & BREAKDOWN (100 Base Points):
 * 1. Hit Rate (30 pts max):
 *    - Formula: (hitRate / 100) * 30
 * 2. Average Return Performance (20 pts max):
 *    - Formula: clamp(10 + (avgReturn * 0.67), 0, 20)
 *    - +15% avg return yields 20 pts, 0% yields 10 pts, -15% or worse yields 0 pts.
 * 3. Risk Discipline (20 pts max):
 *    - Formula: (callsWithStopLoss / totalCalls) * 20
 * 4. Track Record & Sample Size (15 pts max):
 *    - Volume: min(10, (totalCalls / 12) * 10)
 *    - Longevity: min(5, yearsActive * 1.0)
 * 5. Transparency & Governance (15 pts max):
 *    - Discloses paid promotions: 10 pts (0 if undisclosed)
 *    - Advisor registration declared: 5 pts
 *
 * PENALTIES DEDUCTED FROM BASE:
 * - Claims Guaranteed Returns: -20 pts (regulatory red flag)
 * - Undisclosed Paid Promotions: -10 pts (conflict of interest)
 * - Small Sample Size (< 10 calls): -5 pts (statistical insufficiency)
 *
 * FINAL SCORE:
 * - Clamped strictly to range [0, 100].
 * - Labels:
 *     >= 75: "Strong signals" (emerald)
 *     50 - 74: "Mixed signals" (amber)
 *     < 50: "Weak signals" (rose)
 *   (Strictly avoiding subjective terms like "trustworthy", "scam", or "fraud")
 */

import { FINFLUENCERS, RECOMMENDATIONS } from '../data/finfluencers.js';

export const SCORE_WEIGHTS = {
  hitRate: 30,
  avgReturn: 20,
  riskDiscipline: 20,
  trackRecord: 15,
  transparency: 15,
};

export const PENALTY_VALUES = {
  guaranteedReturns: -20,
  undisclosedPromotions: -10,
  smallSample: -5,
};

/**
 * Computes comprehensive statistical audit and credibility score for a finfluencer.
 * @param {Object} profile - Finfluencer profile object
 * @param {Array} calls - Array of recommendation calls
 * @returns {Object} Complete audited stats and component score breakdown
 */
export function computeFinfluencerStats(profile, calls = []) {
  const safeCalls = Array.isArray(calls) ? calls : [];
  const totalCalls = safeCalls.length;

  if (totalCalls === 0) {
    const penalties = [];
    let penaltySum = 0;
    if (profile?.claimsGuaranteedReturns) {
      penalties.push({
        label: 'Claims guaranteed returns',
        penalty: PENALTY_VALUES.guaranteedReturns,
      });
      penaltySum += PENALTY_VALUES.guaranteedReturns;
    }
    if (profile?.disclosesPaidPromotions === false) {
      penalties.push({
        label: 'Undisclosed paid promotions',
        penalty: PENALTY_VALUES.undisclosedPromotions,
      });
      penaltySum += PENALTY_VALUES.undisclosedPromotions;
    }
    penalties.push({
      label: 'Zero recommendation history',
      penalty: PENALTY_VALUES.smallSample,
    });
    penaltySum += PENALTY_VALUES.smallSample;

    const finalScore = Math.max(0, Math.min(100, Math.round(penaltySum)));

    return {
      profile,
      totalCalls: 0,
      winsCount: 0,
      lossesCount: 0,
      neutralCount: 0,
      hitRate: 0,
      avgReturn: 0,
      medianReturn: 0,
      bestCall: null,
      worstCall: null,
      avgHoldingDays: 0,
      stopLossCount: 0,
      riskDiscipline: 0,
      cumulativeHistory: [],
      outcomeCounts: {
        'Target hit': 0,
        'Stop-loss hit': 0,
        'Closed in profit': 0,
        'Closed in loss': 0,
        Expired: 0,
      },
      breakdown: {
        hitRatePts: 0,
        avgReturnPts: 0,
        riskDisciplinePts: 0,
        trackRecordPts: 0,
        transparencyPts: 0,
        baseTotal: 0,
        penalties,
        penaltySum,
        finalScore,
      },
      credibilityScore: finalScore,
      label: 'Weak signals',
      warningFlags: penalties.map((p) => p.label),
    };
  }

  // 1. Core Call Metrics
  let wins = 0;
  let losses = 0;
  let neutrals = 0;
  let sumReturn = 0;
  let sumHolding = 0;
  let withStopLoss = 0;

  const returns = [];
  const outcomeCounts = {
    'Target hit': 0,
    'Stop-loss hit': 0,
    'Closed in profit': 0,
    'Closed in loss': 0,
    Expired: 0,
  };

  let bestCall = safeCalls[0];
  let worstCall = safeCalls[0];

  safeCalls.forEach((call) => {
    const ret = Number(call.returnPercent) || 0;
    returns.push(ret);
    sumReturn += ret;
    sumHolding += Number(call.holdingDays) || 0;

    if (ret > 0) wins++;
    else if (ret < 0) losses++;
    else neutrals++;

    if (call.stopLoss !== null && call.stopLoss !== undefined && Number.isFinite(call.stopLoss)) {
      withStopLoss++;
    }

    if (call.outcome && outcomeCounts[call.outcome] !== undefined) {
      outcomeCounts[call.outcome]++;
    }

    if (!bestCall || ret > (Number(bestCall.returnPercent) || 0)) {
      bestCall = call;
    }
    if (!worstCall || ret < (Number(worstCall.returnPercent) || 0)) {
      worstCall = call;
    }
  });

  const hitRate = Math.round((wins / totalCalls) * 1000) / 10; // e.g. 72.7%
  const avgReturn = Math.round((sumReturn / totalCalls) * 100) / 100;
  const avgHoldingDays = Math.round((sumHolding / totalCalls) * 10) / 10;
  const riskDiscipline = Math.round((withStopLoss / totalCalls) * 1000) / 10;

  // Median Return
  returns.sort((a, b) => a - b);
  const mid = Math.floor(returns.length / 2);
  const medianReturn =
    returns.length % 2 !== 0
      ? returns[mid]
      : Math.round(((returns[mid - 1] + returns[mid]) / 2) * 100) / 100;

  // Cumulative series for Recharts
  const sortedCalls = [...safeCalls].sort((a, b) => new Date(a.date) - new Date(b.date));
  let runningCum = 0;
  const cumulativeHistory = sortedCalls.map((c, idx) => {
    runningCum += Number(c.returnPercent) || 0;
    return {
      index: idx + 1,
      date: c.date,
      symbol: c.symbol,
      action: c.action,
      callReturn: Number(c.returnPercent) || 0,
      cumulativeReturn: Math.round(runningCum * 100) / 100,
    };
  });

  // 2. Score Calculation Components
  // Component A: Hit Rate (30 pts max)
  const hitRatePts = Math.round(((hitRate / 100) * SCORE_WEIGHTS.hitRate) * 10) / 10;

  // Component B: Average Return Performance (20 pts max)
  // 15% avg return = 20 pts; 0% avg return = 10 pts; -15% avg return = 0 pts
  const rawAvgPts = 10 + avgReturn * 0.67;
  const avgReturnPts = Math.round(Math.max(0, Math.min(SCORE_WEIGHTS.avgReturn, rawAvgPts)) * 10) / 10;

  // Component C: Risk Discipline (20 pts max)
  const riskDisciplinePts =
    Math.round(((riskDiscipline / 100) * SCORE_WEIGHTS.riskDiscipline) * 10) / 10;

  // Component D: Track Record & Longevity (15 pts max)
  const volumePts = Math.min(10, (totalCalls / 12) * 10);
  const longevityPts = Math.min(5, (profile?.yearsActive || 0) * 1.0);
  const trackRecordPts = Math.round((volumePts + longevityPts) * 10) / 10;

  // Component E: Transparency & Disclosures (15 pts max)
  const promoPts = profile?.disclosesPaidPromotions ? 10 : 0;
  const regPts = profile?.registeredAdvisorClaim ? 5 : 0;
  const transparencyPts = promoPts + regPts;

  const baseTotal =
    Math.round(
      (hitRatePts + avgReturnPts + riskDisciplinePts + trackRecordPts + transparencyPts) * 10
    ) / 10;

  // 3. Penalties & Warning Flags
  const penalties = [];
  const warningFlags = [];

  if (profile?.claimsGuaranteedReturns) {
    penalties.push({
      label: 'Claims guaranteed returns',
      penalty: PENALTY_VALUES.guaranteedReturns,
    });
    warningFlags.push('Claims guaranteed returns (-20 pts penalty)');
  }

  if (profile?.disclosesPaidPromotions === false) {
    penalties.push({
      label: 'Undisclosed paid promotions',
      penalty: PENALTY_VALUES.undisclosedPromotions,
    });
    warningFlags.push('Does not disclose commercial brand sponsors (-10 pts penalty)');
  }

  if (totalCalls < 10) {
    penalties.push({
      label: 'Small sample size (<10 recommendations)',
      penalty: PENALTY_VALUES.smallSample,
    });
    warningFlags.push(`Small sample size: only ${totalCalls} audited recommendation calls`);
  }

  if (riskDiscipline < 50) {
    warningFlags.push('Low risk discipline: majority of calls lack defined stop-loss');
  }

  if (avgReturn < 0) {
    warningFlags.push('Negative historical average return across recommendations');
  }

  if (profile?.registeredAdvisorClaim === 'Claims SEBI registration') {
    warningFlags.push('SEBI registration claim is unverified fictional data');
  }

  const penaltySum = penalties.reduce((acc, p) => acc + p.penalty, 0);
  const rawFinal = baseTotal + penaltySum;
  const finalScore = Math.max(0, Math.min(100, Math.round(rawFinal)));

  // 4. Categorical Label
  let label = 'Weak signals';
  if (finalScore >= 75) {
    label = 'Strong signals';
  } else if (finalScore >= 50) {
    label = 'Mixed signals';
  }

  return {
    profile,
    totalCalls,
    winsCount: wins,
    lossesCount: losses,
    neutralCount: neutrals,
    hitRate,
    avgReturn,
    medianReturn,
    bestCall,
    worstCall,
    avgHoldingDays,
    stopLossCount: withStopLoss,
    riskDiscipline,
    cumulativeHistory,
    outcomeCounts,
    breakdown: {
      hitRatePts,
      avgReturnPts,
      riskDisciplinePts,
      trackRecordPts,
      transparencyPts,
      baseTotal,
      penalties,
      penaltySum,
      finalScore,
    },
    credibilityScore: finalScore,
    label,
    warningFlags,
  };
}

/**
 * Returns all finfluencers mapped with their pre-calculated credibility stats.
 */
export function getAllFinfluencersWithStats() {
  return FINFLUENCERS.map((profile) => {
    const calls = RECOMMENDATIONS.filter((r) => r.finfluencerId === profile.id);
    return computeFinfluencerStats(profile, calls);
  });
}

/**
 * Retrieves a single finfluencer with full audited stats by ID.
 * @param {string} id
 */
export function getFinfluencerById(id) {
  const profile = FINFLUENCERS.find((f) => f.id === id);
  if (!profile) return null;
  const calls = RECOMMENDATIONS.filter((r) => r.finfluencerId === id);
  return {
    ...computeFinfluencerStats(profile, calls),
    recommendations: calls.sort((a, b) => new Date(b.date) - new Date(a.date)),
  };
}

/**
 * Finds recent sample recommendations for a specific stock symbol.
 * Useful for the Stock Detail integration card.
 * @param {string} symbol - e.g. 'RELIANCE', 'TATAMOTORS'
 * @param {number} limit - Maximum number of calls to return (default 3)
 */
export function getRecommendationsForStock(symbol, limit = 3) {
  if (!symbol) return [];
  const sym = symbol.toUpperCase();
  const matched = RECOMMENDATIONS.filter((r) => r.symbol === sym);
  const finMap = new Map(FINFLUENCERS.map((f) => [f.id, f]));

  return matched
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, limit)
    .map((r) => ({
      ...r,
      finfluencer: finMap.get(r.finfluencerId) || null,
    }));
}

/**
 * Calculates aggregate stats for leaderboard overview tiles.
 */
export function getLeaderboardSummary() {
  const all = getAllFinfluencersWithStats();
  const total = all.length;
  if (total === 0) {
    return { total: 0, avgHitRate: 0, avgScore: 0, withWarningsCount: 0 };
  }

  const sumHitRate = all.reduce((acc, f) => acc + f.hitRate, 0);
  const sumScore = all.reduce((acc, f) => acc + f.credibilityScore, 0);
  const withWarningsCount = all.filter((f) => f.warningFlags.length > 0).length;

  return {
    total,
    avgHitRate: Math.round((sumHitRate / total) * 10) / 10,
    avgScore: Math.round(sumScore / total),
    withWarningsCount,
  };
}

export default {
  SCORE_WEIGHTS,
  PENALTY_VALUES,
  computeFinfluencerStats,
  getAllFinfluencersWithStats,
  getFinfluencerById,
  getRecommendationsForStock,
  getLeaderboardSummary,
};
