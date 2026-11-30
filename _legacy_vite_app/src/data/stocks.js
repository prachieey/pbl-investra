import { getStockSnapshot, isSnapshotAvailable, snapshotMeta } from './snapshotLoader.js';

/**
 * Seeded pseudo-random number generator (Park-Miller LCG)
 * Preserved for deterministic simulated fallback when snapshot is missing or fails.
 */
function createSeededRng(seed) {
  let s = Math.abs(seed) % 2147483647;
  if (s <= 0) s += 2147483646;
  return function () {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates 90 daily closing prices deterministically, ending exactly at currentPrice
 * Used only when falling back to simulated data.
 */
function generateDeterministicHistory(seed, currentPrice, volatility = 0.015) {
  const rng = createSeededRng(seed);
  const steps = 90;
  const rawDeltas = [0];

  let cumulative = 0;
  for (let i = 1; i < steps; i++) {
    const shock = (rng() - 0.495) * 2 * volatility;
    cumulative += shock;
    rawDeltas.push(cumulative);
  }

  const endDelta = rawDeltas[steps - 1];
  const history = [];
  const today = new Date('2026-10-22T00:00:00Z');

  for (let i = 0; i < steps; i++) {
    const relativeOffset = rawDeltas[i] - endDelta;
    const priceVal = currentPrice * (1 + relativeOffset);
    const dateObj = new Date(today);
    dateObj.setDate(dateObj.getDate() - (steps - 1 - i));

    const dateLabel = dateObj.toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
    });

    history.push({
      index: i,
      date: dateLabel,
      price: Math.round(priceVal * 100) / 100,
      close: Math.round(priceVal * 100) / 100,
    });
  }

  history[steps - 1].price = currentPrice;
  history[steps - 1].close = currentPrice;
  return history;
}

export function formatMarketCapLabel(marketCap) {
  if (marketCap === null || marketCap === undefined || !Number.isFinite(marketCap) || marketCap <= 0) {
    return 'N/A';
  }
  if (marketCap >= 1e12) {
    return `₹${(marketCap / 1e12).toFixed(2)} Lakh Cr`;
  }
  if (marketCap >= 1e7) {
    return `₹${(marketCap / 1e7).toFixed(2)} Cr`;
  }
  return `₹${marketCap.toLocaleString('en-IN')}`;
}

const fallbackStockDefinitions = [
  {
    symbol: 'RELIANCE',
    name: 'Reliance Industries Ltd.',
    sector: 'Energy',
    price: 2942.50,
    previousClose: 2901.80,
    marketCapLabel: '₹19.92 Lakh Cr',
    pe: 27.8,
    high52: 3217.90,
    low52: 2221.05,
    seed: 101,
  },
  {
    symbol: 'TCS',
    name: 'Tata Consultancy Services',
    sector: 'Technology',
    price: 4185.20,
    previousClose: 4122.40,
    marketCapLabel: '₹15.14 Lakh Cr',
    pe: 31.2,
    high52: 4592.25,
    low52: 3311.00,
    seed: 102,
  },
  {
    symbol: 'HDFCBANK',
    name: 'HDFC Bank Ltd.',
    sector: 'Financial Services',
    price: 1682.40,
    previousClose: 1698.10,
    marketCapLabel: '₹12.79 Lakh Cr',
    pe: 19.4,
    high52: 1794.00,
    low52: 1363.55,
    seed: 103,
  },
  {
    symbol: 'INFY',
    name: 'Infosys Ltd.',
    sector: 'Technology',
    price: 1874.90,
    previousClose: 1842.15,
    marketCapLabel: '₹7.78 Lakh Cr',
    pe: 28.6,
    high52: 1991.45,
    low52: 1358.35,
    seed: 104,
  },
  {
    symbol: 'ICICIBANK',
    name: 'ICICI Bank Ltd.',
    sector: 'Financial Services',
    price: 1248.60,
    previousClose: 1229.30,
    marketCapLabel: '₹8.79 Lakh Cr',
    pe: 18.2,
    high52: 1332.00,
    low52: 914.00,
    seed: 105,
  },
  {
    symbol: 'BHARTIARTL',
    name: 'Bharti Airtel Ltd.',
    sector: 'Telecommunications',
    price: 1695.10,
    previousClose: 1664.80,
    marketCapLabel: '₹9.98 Lakh Cr',
    pe: 65.4,
    high52: 1779.00,
    low52: 895.00,
    seed: 106,
  },
  {
    symbol: 'ITC',
    name: 'ITC Ltd.',
    sector: 'FMCG',
    price: 489.30,
    previousClose: 494.50,
    marketCapLabel: '₹6.11 Lakh Cr',
    pe: 29.1,
    high52: 528.55,
    low52: 399.30,
    seed: 107,
  },
  {
    symbol: 'SBIN',
    name: 'State Bank of India',
    sector: 'Financial Services',
    price: 812.75,
    previousClose: 804.20,
    marketCapLabel: '₹7.25 Lakh Cr',
    pe: 11.5,
    high52: 912.10,
    low52: 555.25,
    seed: 108,
  },
  {
    symbol: 'LT',
    name: 'Larsen & Toubro Ltd.',
    sector: 'Construction & Eng.',
    price: 3645.00,
    previousClose: 3612.00,
    marketCapLabel: '₹5.01 Lakh Cr',
    pe: 34.8,
    high52: 3919.90,
    low52: 2865.00,
    seed: 109,
  },
  {
    symbol: 'HINDUNILVR',
    name: 'Hindustan Unilever Ltd.',
    sector: 'FMCG',
    price: 2548.80,
    previousClose: 2580.40,
    marketCapLabel: '₹5.98 Lakh Cr',
    pe: 56.2,
    high52: 3034.50,
    low52: 2172.05,
    seed: 110,
  },
  {
    symbol: 'BAJFINANCE',
    name: 'Bajaj Finance Ltd.',
    sector: 'Financial Services',
    price: 7215.00,
    previousClose: 7080.00,
    marketCapLabel: '₹4.46 Lakh Cr',
    pe: 29.8,
    high52: 8192.00,
    low52: 6365.10,
    seed: 111,
  },
  {
    symbol: 'MARUTI',
    name: 'Maruti Suzuki India Ltd.',
    sector: 'Automobile',
    price: 12450.00,
    previousClose: 12610.00,
    marketCapLabel: '₹3.91 Lakh Cr',
    pe: 27.5,
    high52: 13680.00,
    low52: 9737.50,
    seed: 112,
  },
  {
    symbol: 'SUNPHARMA',
    name: 'Sun Pharmaceutical Ind.',
    sector: 'Healthcare',
    price: 1892.40,
    previousClose: 1865.00,
    marketCapLabel: '₹4.54 Lakh Cr',
    pe: 39.4,
    high52: 1960.00,
    low52: 1095.00,
    seed: 113,
  },
  {
    symbol: 'TATAMOTORS',
    name: 'Tata Motors Ltd.',
    sector: 'Automobile',
    price: 928.30,
    previousClose: 944.80,
    marketCapLabel: '₹3.41 Lakh Cr',
    pe: 10.4,
    high52: 1179.05,
    low52: 621.50,
    seed: 114,
  },
  {
    symbol: 'ASIANPAINT',
    name: 'Asian Paints Ltd.',
    sector: 'Consumer Durables',
    price: 2780.20,
    previousClose: 2815.00,
    marketCapLabel: '₹2.66 Lakh Cr',
    pe: 51.3,
    high52: 3422.95,
    low52: 2670.10,
    seed: 115,
  },
  {
    symbol: 'WIPRO',
    name: 'Wipro Ltd.',
    sector: 'Technology',
    price: 546.10,
    previousClose: 538.70,
    marketCapLabel: '₹2.85 Lakh Cr',
    pe: 23.9,
    high52: 580.00,
    low52: 375.05,
    seed: 116,
  },
];

export const STOCKS = fallbackStockDefinitions.map((fallback) => {
  const snap = getStockSnapshot(fallback.symbol);

  if (snap && typeof snap.price === 'number' && Number.isFinite(snap.price)) {
    const rawHistory = Array.isArray(snap.history) ? snap.history : [];
    const history = rawHistory.map((h, idx) => {
      // Format human-friendly date for Recharts XAxis tooltip
      const dateObj = new Date(h.date);
      const dateLabel = isNaN(dateObj.getTime())
        ? h.date
        : dateObj.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
      return {
        index: idx,
        date: dateLabel,
        isoDate: h.date,
        close: h.close,
        price: h.close,
        open: h.open ?? h.close,
        high: h.high ?? h.close,
        low: h.low ?? h.close,
      };
    });

    const sparkline = history.length > 0
      ? history.slice(-20).map((h) => h.close)
      : [snap.prevClose, snap.price];

    const latestBar = history.length > 0 ? history[history.length - 1] : null;
    const sessionOpen =
      typeof snap.open === 'number' && Number.isFinite(snap.open)
        ? snap.open
        : typeof latestBar?.open === 'number' && Number.isFinite(latestBar.open)
          ? latestBar.open
          : snap.prevClose;

    return {
      symbol: fallback.symbol,
      yahooTicker: snap.yahooTicker || `${fallback.symbol}.NS`,
      name: snap.name || fallback.name,
      sector: snap.sector || fallback.sector,
      price: snap.price,
      open: sessionOpen,
      previousClose: snap.prevClose,
      change: snap.change,
      changePercent: snap.changePercent,
      isPositive: snap.change >= 0,
      marketCap: snap.marketCap,
      marketCapLabel: formatMarketCapLabel(snap.marketCap),
      pe: snap.pe,
      high52: snap.high52,
      low52: snap.low52,
      dayHigh: snap.dayHigh ?? snap.price,
      dayLow: snap.dayLow ?? snap.price,
      lastTradeTime: snap.lastTradeTime,
      marketState: snap.marketState,
      history,
      sparkline,
      isFallback: false,
      dataSource: 'snapshot',
      lastFetchedAt: snapshotMeta.fetchedAt,
    };
  }

  // Fallback to simulated data for this stock if snapshot missing/failed
  const change = Math.round((fallback.price - fallback.previousClose) * 100) / 100;
  const changePercent =
    Math.round(((fallback.price - fallback.previousClose) / fallback.previousClose) * 10000) / 100;
  const history = generateDeterministicHistory(fallback.seed, fallback.price);
  const sparkline = history.slice(-20).map((h) => h.price);

  return {
    ...fallback,
    open: fallback.previousClose,
    yahooTicker: `${fallback.symbol}.NS`,
    change,
    changePercent,
    isPositive: change >= 0,
    marketCap: null,
    dayHigh: Math.round(Math.max(fallback.price, fallback.previousClose) * 1.01 * 100) / 100,
    dayLow: Math.round(Math.min(fallback.price, fallback.previousClose) * 0.99 * 100) / 100,
    lastTradeTime: null,
    marketState: 'CLOSED',
    history,
    sparkline,
    isFallback: true,
    dataSource: 'fallback',
    lastFetchedAt: null,
  };
});

export const isUsingMarketSnapshot = isSnapshotAvailable;
export const marketDataMeta = snapshotMeta;

export default STOCKS;
