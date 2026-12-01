/**
 * INVESTRA AI — Multi-Stock Comparison Insights
 * Pure rule-based helpers for side-by-side return, volatility, and valuation takeaways.
 */

import {
  calculatePeriodChange,
  calculateVolatility,
  getDistanceFromHigh,
} from './stockUtils.js';

/**
 * Pure function generating 3 to 5 plain-English comparison bullets across 2 to 3 stocks.
 * Rule-based, deterministic, NOT machine learning.
 * @param {Array<object>} stocks
 * @returns {{ bullets: string[], label: string }}
 */
export function generateCompareInsights(stocks) {
  if (!stocks || stocks.length < 2) {
    return {
      bullets: [],
      label: 'Rule-based demo insight • not financial advice',
    };
  }

  const enriched = stocks.map((stock) => {
    const history90 = stock.history ? stock.history.slice(-90) : [];
    const change3M = calculatePeriodChange(history90).changePercent;
    const vol = calculateVolatility(stock.history).annualizedPercent;
    const distHigh = getDistanceFromHigh(stock.price, stock.high52);

    return {
      stock,
      symbol: stock.symbol,
      sector: stock.sector,
      pe: stock.pe,
      price: stock.price,
      high52: stock.high52,
      change3M,
      vol,
      distHigh,
    };
  });

  const bullets = [];

  // 1. Strongest 3-Month Performance
  const sortedBy3M = [...enriched].sort((a, b) => b.change3M - a.change3M);
  const topPerformer = sortedBy3M[0];
  const sign3M = topPerformer.change3M >= 0 ? '+' : '';
  bullets.push(
    `${topPerformer.symbol} demonstrated the strongest 3-month momentum (${sign3M}${topPerformer.change3M}%), leading the comparative peer group across simulated sessions.`
  );

  // 2. Least Volatile
  const sortedByVol = [...enriched].sort((a, b) => a.vol - b.vol);
  const lowestVol = sortedByVol[0];
  bullets.push(
    `${lowestVol.symbol} exhibited the lowest annualized volatility (~${lowestVol.vol}%), signaling the highest defensive capital stability in this comparison.`
  );

  // 3. Lowest P/E Multiple (ignoring nulls)
  const validPeStocks = enriched.filter(
    (e) => typeof e.pe === 'number' && Number.isFinite(e.pe) && e.pe > 0
  );
  if (validPeStocks.length > 0) {
    const sortedByPe = [...validPeStocks].sort((a, b) => a.pe - b.pe);
    const lowestPe = sortedByPe[0];
    bullets.push(
      `${lowestPe.symbol} trades at the lowest valuation multiple (${lowestPe.pe}x P/E), offering defensive value compared to higher-multiple peers.`
    );
  }

  // 4. Proximity to 52-Week High (ignoring nulls)
  const validHighStocks = enriched.filter(
    (e) => typeof e.high52 === 'number' && Number.isFinite(e.high52) && e.high52 > 0
  );
  if (validHighStocks.length > 0) {
    const sortedByHigh = [...validHighStocks].sort((a, b) => a.distHigh - b.distHigh);
    const closestHigh = sortedByHigh[0];
    bullets.push(
      `${closestHigh.symbol} trades closest to its 52-week peak (${closestHigh.distHigh}% from ₹${closestHigh.high52.toLocaleString('en-IN')}), indicating robust institutional conviction.`
    );
  }

  // 5. Caution / Correlation Note: Same Sector or Volatility Divergence
  const sectorCounts = {};
  enriched.forEach((item) => {
    sectorCounts[item.sector] = (sectorCounts[item.sector] || []).concat(item.symbol);
  });

  const sharedSectorEntry = Object.entries(sectorCounts).find(
    ([, symbols]) => symbols.length >= 2
  );

  const highestVol = sortedByVol[sortedByVol.length - 1];
  const volSpread = Math.round((highestVol.vol - lowestVol.vol) * 10) / 10;

  if (sharedSectorEntry) {
    const [sectorName, symbols] = sharedSectorEntry;
    bullets.push(
      `Sector concentration note: ${symbols.join(' and ')} both operate in ${sectorName}, so a combined portfolio allocation would carry correlated industry risks.`
    );
  } else if (volSpread >= 6.0) {
    bullets.push(
      `Risk divergence note: A ${volSpread}% spread in annualized volatility between ${highestVol.symbol} (~${highestVol.vol}%) and ${lowestVol.symbol} (~${lowestVol.vol}%) implies differing risk-adjusted profiles.`
    );
  } else {
    bullets.push(
      `Diversification note: The selected stocks belong to distinct market sectors (${Array.from(new Set(enriched.map((s) => s.sector))).join(', ')}), providing balanced industry diversification.`
    );
  }

  return {
    bullets,
    label: 'Rule-based demo insight • not financial advice',
  };
}

export default generateCompareInsights;
