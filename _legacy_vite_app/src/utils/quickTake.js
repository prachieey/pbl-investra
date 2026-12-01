/**
 * INVESTRA AI — Quantitative Quick Take Generator
 * Produces deterministic, rule-based summary bullets for an individual stock.
 */

import { calculatePeriodChange, calculateVolatility } from './stockUtils.js';

/**
 * Pure function generating deterministic, rule-based quantitative summary bullets for a stock.
 * NOT machine learning.
 * @param {object} stock
 * @returns {{ bullets: string[], label: string }}
 */
export function generateQuickTake(stock) {
  if (!stock) {
    return {
      bullets: [],
      label: 'Rule-based demo insight • not financial advice',
    };
  }

  const bullets = [];

  // 1. 30-Day Trajectory
  const history30 = stock.history ? stock.history.slice(-30) : [];
  const trajectory = calculatePeriodChange(history30);
  const trajectorySign = trajectory.changePercent >= 0 ? '+' : '';

  if (trajectory.changePercent >= 4.0) {
    bullets.push(
      `Strong 30-day trajectory (${trajectorySign}${trajectory.changePercent}%), displaying consistent institutional accumulation across simulated sessions.`
    );
  } else if (trajectory.changePercent >= 0) {
    bullets.push(
      `Constructive 30-day upward bias (${trajectorySign}${trajectory.changePercent}%), maintaining support above recent trading averages.`
    );
  } else if (trajectory.changePercent >= -4.0) {
    bullets.push(
      `Mild 30-day consolidation (${trajectory.changePercent}%), oscillating within a tight sideways range without major breakdown.`
    );
  } else {
    bullets.push(
      `Notable 30-day pullback (${trajectory.changePercent}%), reflecting short-term sector rotation and corrective price action.`
    );
  }

  // 2. 52-Week High Proximity
  if (
    typeof stock.high52 === 'number' &&
    Number.isFinite(stock.high52) &&
    stock.high52 > 0 &&
    stock.price
  ) {
    const distFromHigh =
      Math.round(((stock.high52 - stock.price) / stock.high52) * 1000) / 10;

    if (distFromHigh <= 5.0) {
      bullets.push(
        `Trading within ${distFromHigh}% of its 52-week peak (₹${stock.high52.toLocaleString('en-IN')}), signaling sustained investor conviction.`
      );
    } else if (distFromHigh <= 15.0) {
      bullets.push(
        `Trading ${distFromHigh}% below its 52-week high, preserving an upper-quartile valuation channel relative to historical range.`
      );
    } else {
      bullets.push(
        `Trading ${distFromHigh}% off its 52-week high, offering a deeper discount compared to cyclical peak valuations.`
      );
    }
  }

  // 3. Volatility Profile
  const { annualizedPercent } = calculateVolatility(stock.history);
  if (annualizedPercent < 15.0) {
    bullets.push(
      `Low annualized price volatility (~${annualizedPercent}%), characteristic of resilient blue-chip stability with minimal drawdown risk.`
    );
  } else if (annualizedPercent <= 24.0) {
    bullets.push(
      `Moderate annualized volatility (~${annualizedPercent}%), in line with benchmark ${stock.sector} sector peers.`
    );
  } else {
    bullets.push(
      `Dynamic annualized volatility (~${annualizedPercent}%), indicating higher beta sensitivity and wider intraday price oscillations.`
    );
  }

  // 4. Valuation / P/E multiple
  if (typeof stock.pe === 'number' && Number.isFinite(stock.pe) && stock.pe > 0) {
    if (stock.pe < 16.0) {
      bullets.push(
        `Attractive valuation profile at ${stock.pe}x P/E, presenting defensive fundamental value relative to broader index multiples.`
      );
    } else if (stock.pe <= 35.0) {
      bullets.push(
        `Balanced market pricing at ${stock.pe}x P/E, reflecting sustainable earnings quality within ${stock.sector}.`
      );
    } else {
      bullets.push(
        `Premium growth valuation multiple of ${stock.pe}x P/E, reflecting market expectation of continued operating expansion.`
      );
    }
  } else {
    bullets.push(
      `Valuation multiple is currently unlisted or not applicable in this snapshot.`
    );
  }

  return {
    bullets,
    label: 'Rule-based demo insight • not financial advice',
  };
}

export default generateQuickTake;
