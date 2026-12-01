/**
 * Live Market Quotes Serverless Endpoint (`_legacy_vite_app/api/market-quotes.js`)
 *
 * Purpose:
 *   Vercel serverless function (`GET /api/market-quotes`) that fetches fresh delayed
 *   NSE stock quotes (16 large-cap stocks) and 4 Indian market indices (NIFTY 50, SENSEX,
 *   BANK NIFTY, NIFTY IT) from Yahoo Finance (`yahoo-finance2`).
 *   Cached at the CDN edge for 30s (`s-maxage=30`) unless `?force=1` is passed.
 */

import YahooFinance from 'yahoo-finance2';
import { metric } from '@vercel/functions';

const yf = new YahooFinance({
  suppressNotices: ['yahooSurvey', 'ripHistorical'],
});

const STOCK_TICKERS = {
  RELIANCE: 'RELIANCE.NS',
  TCS: 'TCS.NS',
  HDFCBANK: 'HDFCBANK.NS',
  INFY: 'INFY.NS',
  ICICIBANK: 'ICICIBANK.NS',
  BHARTIARTL: 'BHARTIARTL.NS',
  ITC: 'ITC.NS',
  SBIN: 'SBIN.NS',
  LT: 'LT.NS',
  HINDUNILVR: 'HINDUNILVR.NS',
  BAJFINANCE: 'BAJFINANCE.NS',
  MARUTI: 'MARUTI.NS',
  SUNPHARMA: 'SUNPHARMA.NS',
  TATAMOTORS: 'TMCV.NS',
  ASIANPAINT: 'ASIANPAINT.NS',
  WIPRO: 'WIPRO.NS',
};

const INDEX_TICKERS = {
  'nifty-50': '^NSEI',
  sensex: '^BSESN',
  'bank-nifty': '^NSEBANK',
  'nifty-it': '^CNXIT',
};

function round2(n) {
  return typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function toIsoTime(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'number') {
    const ms = value < 1e12 ? value * 1000 : value;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

async function fetchQuotesPayload() {
  const tickerList = [
    ...Object.values(STOCK_TICKERS),
    ...Object.values(INDEX_TICKERS),
  ];

  const rawQuotes = await yf.quote(tickerList);
  const quotesArray = Array.isArray(rawQuotes) ? rawQuotes : [rawQuotes];
  const byTicker = new Map();
  for (const q of quotesArray) {
    if (q && q.symbol) {
      byTicker.set(q.symbol, q);
    }
  }

  const stocks = {};
  for (const [symbol, ticker] of Object.entries(STOCK_TICKERS)) {
    const q = byTicker.get(ticker);
    if (!q || typeof q.regularMarketPrice !== 'number') continue;

    const price = round2(q.regularMarketPrice);
    const prevClose = round2(q.regularMarketPreviousClose ?? price);
    const change = round2(q.regularMarketChange ?? (price - prevClose));
    const changePercent = round2(
      q.regularMarketChangePercent ??
        (prevClose ? ((price - prevClose) / prevClose) * 100 : 0)
    );

    stocks[symbol] = {
      symbol,
      yahooTicker: ticker,
      price,
      open: round2(q.regularMarketOpen ?? prevClose),
      prevClose,
      change,
      changePercent,
      dayHigh: round2(q.regularMarketDayHigh ?? price),
      dayLow: round2(q.regularMarketDayLow ?? price),
      marketCap: typeof q.marketCap === 'number' && Number.isFinite(q.marketCap) ? q.marketCap : null,
      pe: round2(q.trailingPE),
      high52: round2(q.fiftyTwoWeekHigh),
      low52: round2(q.fiftyTwoWeekLow),
      lastTradeTime: toIsoTime(q.regularMarketTime),
      marketState: q.marketState || 'CLOSED',
    };
  }

  const indices = {};
  for (const [id, ticker] of Object.entries(INDEX_TICKERS)) {
    const q = byTicker.get(ticker);
    if (!q || typeof q.regularMarketPrice !== 'number') continue;

    const value = round2(q.regularMarketPrice);
    const prevClose = round2(q.regularMarketPreviousClose ?? value);
    const change = round2(q.regularMarketChange ?? (value - prevClose));
    const changePercent = round2(
      q.regularMarketChangePercent ??
        (prevClose ? ((value - prevClose) / prevClose) * 100 : 0)
    );

    indices[id] = {
      id,
      ticker,
      value,
      prevClose,
      change,
      changePercent,
      lastTradeTime: toIsoTime(q.regularMarketTime),
      marketState: q.marketState || 'CLOSED',
    };
  }

  return {
    fetchedAt: new Date().toISOString(),
    source: 'Yahoo Finance (auto-refreshing)',
    stockCount: Object.keys(stocks).length,
    indexCount: Object.keys(indices).length,
    stocks,
    indices,
  };
}

export async function GET(request) {
  const startedAt = performance.now();
  let outcome = 'success';

  try {
    const urlObj = new URL(request.url);
    const force = urlObj.searchParams.get('force') === '1';
    const payload = await fetchQuotesPayload();

    return Response.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': force
          ? 'no-store'
          : 'public, s-maxage=30, stale-while-revalidate=60',
      },
    });
  } catch (error) {
    outcome = 'error';
    console.error('[api/market-quotes] Quote fetch failed:', error);
    return Response.json(
      {
        error: 'Failed to fetch live quotes from Yahoo Finance',
        message: error?.message || 'Unknown error',
      },
      { status: 502 }
    );
  } finally {
    metric('market_quotes.fetch', 1, { outcome });
    metric('market_quotes.duration_ms', Math.round(performance.now() - startedAt), { outcome });
  }
}
