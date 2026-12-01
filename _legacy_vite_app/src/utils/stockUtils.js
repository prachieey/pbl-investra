/**
 * Reusable financial and stock calculation helpers
 */

/**
 * Calculates price change and percent change over a given history slice
 * @param {Array<{ price: number }>} historySlice
 */
export function calculatePeriodChange(historySlice) {
  if (!historySlice || historySlice.length < 2) {
    return { change: 0, changePercent: 0, isPositive: true };
  }

  const startPrice = historySlice[0].price;
  const endPrice = historySlice[historySlice.length - 1].price;
  const change = Math.round((endPrice - startPrice) * 100) / 100;
  const changePercent =
    startPrice > 0 ? Math.round(((endPrice - startPrice) / startPrice) * 10000) / 100 : 0;

  return {
    startPrice,
    endPrice,
    change,
    changePercent,
    isPositive: change >= 0,
  };
}

/**
 * Calculates annualized volatility based on sample daily returns
 * @param {Array<{ price: number }>} history
 * @returns {{ dailyStdDev: number, annualizedPercent: number }}
 */
export function calculateVolatility(history) {
  if (!history || history.length < 5) {
    return { dailyStdDev: 0, annualizedPercent: 18.0 };
  }

  const returns = [];
  for (let i = 1; i < history.length; i++) {
    const prev = history[i - 1].price;
    const curr = history[i].price;
    if (prev > 0) {
      returns.push((curr - prev) / prev);
    }
  }

  if (returns.length === 0) return { dailyStdDev: 0, annualizedPercent: 18.0 };

  const mean = returns.reduce((acc, val) => acc + val, 0) / returns.length;
  const variance =
    returns.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / (returns.length - 1);
  const dailyStdDev = Math.sqrt(variance);
  // 252 trading days per year
  const annualizedPercent = Math.round(dailyStdDev * Math.sqrt(252) * 1000) / 10;

  return {
    dailyStdDev,
    annualizedPercent,
  };
}

/**
 * Computes where current price sits between 52W Low and 52W High (0 to 100)
 */
export function get52WeekPosition(price, low52, high52) {
  if (!low52 || !high52 || high52 <= low52) return 50;
  const position = ((price - low52) / (high52 - low52)) * 100;
  return Math.max(0, Math.min(100, Math.round(position * 10) / 10));
}

/**
 * Derives simulated day high and low deterministically
 */
export function deriveDayRange(stock) {
  const seed = stock.seed || 100;
  const spreadFactor = 0.008 + ((seed % 10) / 1000); // 0.8% - 1.7%
  const higherAnchor = Math.max(stock.price, stock.previousClose);
  const lowerAnchor = Math.min(stock.price, stock.previousClose);

  const dayHigh = Math.round(higherAnchor * (1 + spreadFactor * 0.75) * 100) / 100;
  const dayLow = Math.round(lowerAnchor * (1 - spreadFactor * 0.75) * 100) / 100;

  return {
    dayHigh,
    dayLow,
  };
}

/**
 * Extracts approximate numeric value in Crores from marketCapLabel (e.g. "₹19.92 Lakh Cr" -> 1992000)
 */
export function parseMarketCapWeight(marketCapLabel) {
  if (!marketCapLabel) return 0;
  const match = marketCapLabel.match(/([0-9.]+)/);
  if (!match) return 0;
  const num = parseFloat(match[1]);
  if (marketCapLabel.includes('Lakh Cr')) {
    return num * 100000;
  }
  if (marketCapLabel.includes('Cr')) {
    return num;
  }
  return num;
}

/**
 * Filters and sorts stocks collection based on query criteria
 */
export function filterAndSortStocks(stocks, options = {}) {
  const {
    query = '',
    sector = 'All',
    movement = 'all', // 'all' | 'gainers' | 'losers'
    sort = 'gainers', // 'gainers' | 'losers' | 'price_desc' | 'price_asc' | 'market_cap' | 'pe_asc' | 'name_asc'
    watchlistOnly = false,
    watchlist = [],
  } = options;

  let filtered = stocks.filter((stock) => {
    // 1. Text Search query (symbol or name)
    if (query && query.trim() !== '') {
      const q = query.trim().toLowerCase();
      const matchSymbol = stock.symbol.toLowerCase().includes(q);
      const matchName = stock.name.toLowerCase().includes(q);
      if (!matchSymbol && !matchName) return false;
    }

    // 2. Sector filter
    if (sector && sector !== 'All') {
      if (stock.sector.toLowerCase() !== sector.toLowerCase()) {
        return false;
      }
    }

    // 3. Movement filter
    if (movement === 'gainers' && stock.change < 0) return false;
    if (movement === 'losers' && stock.change >= 0) return false;

    // 4. Watchlist filter
    if (watchlistOnly) {
      if (!watchlist.includes(stock.symbol.toUpperCase())) {
        return false;
      }
    }

    return true;
  });

  // Sort logic
  filtered = [...filtered].sort((a, b) => {
    switch (sort) {
      case 'gainers':
        return b.changePercent - a.changePercent;
      case 'losers':
        return a.changePercent - b.changePercent;
      case 'price_desc':
        return b.price - a.price;
      case 'price_asc':
        return a.price - b.price;
      case 'market_cap': {
        const capA = typeof a.marketCap === 'number' && Number.isFinite(a.marketCap) && a.marketCap > 0
          ? a.marketCap
          : parseMarketCapWeight(a.marketCapLabel);
        const capB = typeof b.marketCap === 'number' && Number.isFinite(b.marketCap) && b.marketCap > 0
          ? b.marketCap
          : parseMarketCapWeight(b.marketCapLabel);
        const cleanA = capA > 0 ? capA : -1;
        const cleanB = capB > 0 ? capB : -1;
        return cleanB - cleanA;
      }
      case 'pe_asc': {
        const valA = typeof a.pe === 'number' && Number.isFinite(a.pe) && a.pe > 0 ? a.pe : Infinity;
        const valB = typeof b.pe === 'number' && Number.isFinite(b.pe) && b.pe > 0 ? b.pe : Infinity;
        return valA - valB;
      }
      case 'name_asc':
        return a.name.localeCompare(b.name);
      default:
        return b.changePercent - a.changePercent;
    }
  });

  return filtered;
}

/**
 * Calculates distance from 52-week high percentage
 */
export function getDistanceFromHigh(price, high52) {
  if (!price || !high52 || high52 <= 0) return 0;
  const dist = ((high52 - price) / high52) * 100;
  return Math.max(0, Math.round(dist * 100) / 100);
}

/**
 * Generates rebased performance series (base = 100 at t0) for multiple stocks
 * @param {Array<object>} stocks
 * @param {string} range '1W' | '1M' | '3M'
 * @returns {Array<object>}
 */
export function generateRebasedSeries(stocks, range = '1M') {
  if (!stocks || stocks.length === 0) return [];
  const sliceCount = range === '1W' ? 7 : range === '1M' ? 30 : 90;

  const validStocks = stocks.filter((s) => s && Array.isArray(s.history) && s.history.length >= sliceCount);
  if (validStocks.length === 0) return [];

  const stockSlices = validStocks.map((s) => {
    const slice = s.history.slice(-sliceCount);
    return {
      symbol: s.symbol,
      slice,
      basePrice: slice[0]?.price || 1,
    };
  });

  const series = [];
  for (let i = 0; i < sliceCount; i++) {
    const dateLabel = stockSlices[0].slice[i]?.date || `Day ${i + 1}`;
    const point = { date: dateLabel };

    stockSlices.forEach(({ symbol, slice, basePrice }) => {
      const p = slice[i]?.price || basePrice;
      const rebased = Math.round((p / basePrice) * 10000) / 100;
      const netReturn = Math.round(((p - basePrice) / basePrice) * 10000) / 100;
      point[symbol] = rebased;
      point[`${symbol}_return`] = netReturn;
    });

    series.push(point);
  }

  return series;
}

