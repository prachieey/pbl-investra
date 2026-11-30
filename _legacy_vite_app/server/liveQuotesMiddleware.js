import YahooFinance from 'yahoo-finance2';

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

const CACHE_TTL_MS = 30_000;
const FORCE_MIN_INTERVAL_MS = 10_000;

let cachedPayload = null;
let lastFetchMs = 0;
let inFlightPromise = null;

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

async function fetchLiveQuotes() {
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

function createMiddleware() {
  return async (req, res, next) => {
    if (!req.url || !req.url.startsWith('/api/market-quotes')) {
      return next();
    }

    try {
      const urlObj = new URL(req.url, 'http://localhost');
      const force = urlObj.searchParams.get('force') === '1';
      const now = Date.now();
      const age = now - lastFetchMs;

      const canUseCache =
        cachedPayload &&
        ((!force && age < CACHE_TTL_MS) || (force && age < FORCE_MIN_INTERVAL_MS));

      if (!canUseCache) {
        if (!inFlightPromise) {
          inFlightPromise = fetchLiveQuotes()
            .then((data) => {
              cachedPayload = data;
              lastFetchMs = Date.now();
              return data;
            })
            .finally(() => {
              inFlightPromise = null;
            });
        }
        await inFlightPromise;
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(cachedPayload));
    } catch (err) {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          error: 'Failed to fetch live quotes from Yahoo Finance',
          message: err?.message || 'Unknown error',
        })
      );
    }
  };
}

export function liveQuotesPlugin() {
  return {
    name: 'investra-live-quotes',
    configureServer(server) {
      server.middlewares.use(createMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createMiddleware());
    },
  };
}
