import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YahooFinance from 'yahoo-finance2';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const outputPath = path.join(projectRoot, 'src', 'data', 'marketSnapshot.json');

const yf = new YahooFinance({
  suppressNotices: ['yahooSurvey', 'ripHistorical'],
});

// Static metadata that Yahoo Finance does not reliably provide in a clean format
const STOCK_METADATA = {
  RELIANCE: { name: 'Reliance Industries Ltd.', sector: 'Energy' },
  TCS: { name: 'Tata Consultancy Services', sector: 'Technology' },
  HDFCBANK: { name: 'HDFC Bank Ltd.', sector: 'Financial Services' },
  INFY: { name: 'Infosys Ltd.', sector: 'Technology' },
  ICICIBANK: { name: 'ICICI Bank Ltd.', sector: 'Financial Services' },
  BHARTIARTL: { name: 'Bharti Airtel Ltd.', sector: 'Telecommunications' },
  ITC: { name: 'ITC Ltd.', sector: 'FMCG' },
  SBIN: { name: 'State Bank of India', sector: 'Financial Services' },
  LT: { name: 'Larsen & Toubro Ltd.', sector: 'Construction & Eng.' },
  HINDUNILVR: { name: 'Hindustan Unilever Ltd.', sector: 'FMCG' },
  BAJFINANCE: { name: 'Bajaj Finance Ltd.', sector: 'Financial Services' },
  MARUTI: { name: 'Maruti Suzuki India Ltd.', sector: 'Automobile' },
  SUNPHARMA: { name: 'Sun Pharmaceutical Ind.', sector: 'Healthcare' },
  TATAMOTORS: { name: 'Tata Motors Ltd.', sector: 'Automobile' },
  ASIANPAINT: { name: 'Asian Paints Ltd.', sector: 'Consumer Durables' },
  WIPRO: { name: 'Wipro Ltd.', sector: 'Technology' },
};

// Yahoo ticker mapping with automatic alternative search fallback
const YAHOO_TICKER_MAP = {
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
  // Tata Motors corporate demerger on NSE resulted in TMCV.NS (Tata Motors Ltd) & TMPV.NS
  TATAMOTORS: 'TMCV.NS',
  ASIANPAINT: 'ASIANPAINT.NS',
  WIPRO: 'WIPRO.NS',
};

const INDEX_DEFINITIONS = [
  { id: 'nifty-50', ticker: '^NSEI', name: 'NIFTY 50', shortName: 'NIFTY' },
  { id: 'sensex', ticker: '^BSESN', name: 'BSE SENSEX', shortName: 'SENSEX' },
  { id: 'bank-nifty', ticker: '^NSEBANK', name: 'BANK NIFTY', shortName: 'BANK NIFTY' },
  { id: 'nifty-it', ticker: '^CNXIT', name: 'NIFTY IT', shortName: 'NIFTY IT' },
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(fn, description, retries = 1, delayMs = 600) {
  try {
    return await fn();
  } catch (err) {
    if (retries > 0) {
      console.warn(`[RETRY] ${description}: ${err.message}. Retrying in ${delayMs}ms...`);
      await sleep(delayMs);
      return await fn();
    }
    throw err;
  }
}

async function fetchStockData(symbol) {
  const meta = STOCK_METADATA[symbol];
  let primaryTicker = YAHOO_TICKER_MAP[symbol] || `${symbol}.NS`;
  let quote = null;
  let activeTicker = primaryTicker;

  // Try primary ticker
  try {
    quote = await fetchWithRetry(
      () => yf.quote(activeTicker),
      `Quote for ${symbol} (${activeTicker})`
    );
  } catch (err) {
    // If standard symbol fails (e.g. TATAMOTORS.NS), attempt search
    console.warn(`[SEARCH] Primary ticker ${activeTicker} failed for ${symbol}: ${err.message}. Searching alternatives...`);
    try {
      const searchRes = await yf.search(meta.name || symbol);
      const candidates = (searchRes.quotes || []).filter(
        (q) => q.exchange === 'NSI' || (q.symbol && q.symbol.endsWith('.NS'))
      );
      if (candidates.length > 0 && candidates[0].symbol) {
        activeTicker = candidates[0].symbol;
        console.log(`[FOUND] Using discovered ticker ${activeTicker} for ${symbol}`);
        quote = await fetchWithRetry(
          () => yf.quote(activeTicker),
          `Fallback quote for ${symbol} (${activeTicker})`
        );
      } else {
        throw new Error(`No valid NSE ticker found for ${symbol}`);
      }
    } catch (searchErr) {
      throw new Error(`Failed to fetch quote for ${symbol}: ${searchErr.message}`);
    }
  }

  if (!quote || quote.regularMarketPrice === undefined) {
    throw new Error(`Quote data incomplete or empty for ${symbol} (${activeTicker})`);
  }

  await sleep(250);

  // Fetch ~90 trading days of historical chart closes (~140 calendar days)
  const today = new Date();
  const startDate = new Date();
  startDate.setDate(today.getDate() - 150);

  let chartRes = null;
  try {
    chartRes = await fetchWithRetry(
      () =>
        yf.chart(activeTicker, {
          period1: startDate,
          period2: today,
          interval: '1d',
        }),
      `Chart for ${symbol} (${activeTicker})`
    );
  } catch (chartErr) {
    console.warn(`[WARN] Chart data failed for ${symbol}: ${chartErr.message}. Will use empty history.`);
  }

  const rawQuotes = (chartRes && Array.isArray(chartRes.quotes)) ? chartRes.quotes : [];
  const validQuotes = rawQuotes.filter(
    (q) => q && typeof q.close === 'number' && Number.isFinite(q.close) && q.close > 0
  );

  // Take the last 90 trading days
  const recentQuotes = validQuotes.slice(-90);
  const history = recentQuotes.map((q) => {
    const d = q.date instanceof Date ? q.date : new Date(q.date);
    return {
      date: d.toISOString().slice(0, 10),
      close: Math.round(q.close * 100) / 100,
      open: q.open ? Math.round(q.open * 100) / 100 : Math.round(q.close * 100) / 100,
      high: q.high ? Math.round(q.high * 100) / 100 : Math.round(q.close * 100) / 100,
      low: q.low ? Math.round(q.low * 100) / 100 : Math.round(q.close * 100) / 100,
    };
  });

  const price = Math.round(quote.regularMarketPrice * 100) / 100;
  const prevClose =
    typeof quote.regularMarketPreviousClose === 'number'
      ? Math.round(quote.regularMarketPreviousClose * 100) / 100
      : (history.length > 1 ? history[history.length - 2].close : price);
  const change = Math.round((price - prevClose) * 100) / 100;
  const changePercent =
    prevClose > 0 ? Math.round(((price - prevClose) / prevClose) * 10000) / 100 : 0;

  return {
    symbol,
    yahooTicker: activeTicker,
    name: meta.name || quote.shortName || quote.longName || symbol,
    sector: meta.sector || 'Large Cap',
    price,
    prevClose,
    change,
    changePercent,
    marketCap: typeof quote.marketCap === 'number' && quote.marketCap > 0 ? quote.marketCap : null,
    pe: typeof quote.trailingPE === 'number' && Number.isFinite(quote.trailingPE)
      ? Math.round(quote.trailingPE * 100) / 100
      : null,
    high52: typeof quote.fiftyTwoWeekHigh === 'number'
      ? Math.round(quote.fiftyTwoWeekHigh * 100) / 100
      : null,
    low52: typeof quote.fiftyTwoWeekLow === 'number'
      ? Math.round(quote.fiftyTwoWeekLow * 100) / 100
      : null,
    dayHigh: typeof quote.regularMarketDayHigh === 'number'
      ? Math.round(quote.regularMarketDayHigh * 100) / 100
      : (history.length > 0 ? history[history.length - 1].high : price),
    dayLow: typeof quote.regularMarketDayLow === 'number'
      ? Math.round(quote.regularMarketDayLow * 100) / 100
      : (history.length > 0 ? history[history.length - 1].low : price),
    lastTradeTime: quote.regularMarketTime
      ? new Date(quote.regularMarketTime).toISOString()
      : new Date().toISOString(),
    marketState: quote.marketState || 'CLOSED',
    history,
  };
}

async function fetchIndexData(def) {
  let quote = null;
  quote = await fetchWithRetry(
    () => yf.quote(def.ticker),
    `Quote for index ${def.name} (${def.ticker})`
  );

  await sleep(250);

  const today = new Date();
  const startDate = new Date();
  startDate.setDate(today.getDate() - 60);

  let chartRes = null;
  try {
    chartRes = await fetchWithRetry(
      () =>
        yf.chart(def.ticker, {
          period1: startDate,
          period2: today,
          interval: '1d',
        }),
      `Chart for index ${def.name}`
    );
  } catch (err) {
    console.warn(`[WARN] Index chart failed for ${def.name}: ${err.message}`);
  }

  const rawQuotes = (chartRes && Array.isArray(chartRes.quotes)) ? chartRes.quotes : [];
  const validQuotes = rawQuotes.filter(
    (q) => q && typeof q.close === 'number' && Number.isFinite(q.close) && q.close > 0
  );

  const sparkline = validQuotes.slice(-15).map((q) => Math.round(q.close * 100) / 100);

  const price = Math.round(quote.regularMarketPrice * 100) / 100;
  const prevClose =
    typeof quote.regularMarketPreviousClose === 'number'
      ? Math.round(quote.regularMarketPreviousClose * 100) / 100
      : price;
  const change = Math.round((price - prevClose) * 100) / 100;
  const changePercent =
    prevClose > 0 ? Math.round(((price - prevClose) / prevClose) * 10000) / 100 : 0;

  return {
    id: def.id,
    name: def.name,
    shortName: def.shortName,
    ticker: def.ticker,
    value: price,
    prevClose,
    change,
    changePercent,
    lastTradeTime: quote.regularMarketTime
      ? new Date(quote.regularMarketTime).toISOString()
      : new Date().toISOString(),
    marketState: quote.marketState || 'CLOSED',
    sparkline: sparkline.length >= 5 ? sparkline : [prevClose, price],
    history: validQuotes.slice(-30).map((q) => ({
      date: (q.date instanceof Date ? q.date : new Date(q.date)).toISOString().slice(0, 10),
      close: Math.round(q.close * 100) / 100,
    })),
  };
}

async function main() {
  console.log('===========================================================');
  console.log('📡 INVESTRA AI — FETCH REAL NSE MARKET DATA SNAPSHOT');
  console.log('===========================================================');
  console.log(`Timestamp: ${new Date().toISOString()}`);
  console.log(`Target: ${outputPath}\n`);

  const stocksResult = {};
  const indicesResult = {};
  const failed = [];
  const tableRows = [];

  const symbols = Object.keys(STOCK_METADATA);

  console.log(`Fetching 16 stocks sequentially with polite delays...`);
  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i];
    process.stdout.write(`[${i + 1}/16] Fetching ${symbol}... `);
    try {
      const data = await fetchStockData(symbol);
      stocksResult[symbol] = data;
      tableRows.push({
        Type: 'Stock',
        Symbol: symbol,
        Ticker: data.yahooTicker,
        Price: `₹${data.price.toFixed(2)}`,
        'Change %': `${data.changePercent >= 0 ? '+' : ''}${data.changePercent.toFixed(2)}%`,
        'P/E': data.pe !== null ? `${data.pe.toFixed(1)}x` : 'N/A',
        'History Pts': data.history.length,
        Status: '✅ OK',
      });
      console.log(`✅ OK (₹${data.price.toFixed(2)}, ${data.history.length} pts)`);
    } catch (err) {
      console.log(`❌ FAILED: ${err.message}`);
      failed.push({ type: 'stock', symbol, error: err.message });
      tableRows.push({
        Type: 'Stock',
        Symbol: symbol,
        Ticker: YAHOO_TICKER_MAP[symbol] || `${symbol}.NS`,
        Price: 'N/A',
        'Change %': 'N/A',
        'P/E': 'N/A',
        'History Pts': 0,
        Status: '❌ FAILED',
      });
    }
    await sleep(350);
  }

  console.log(`\nFetching 4 indices...`);
  for (let i = 0; i < INDEX_DEFINITIONS.length; i++) {
    const def = INDEX_DEFINITIONS[i];
    process.stdout.write(`[${i + 1}/4] Fetching index ${def.name}... `);
    try {
      const idxData = await fetchIndexData(def);
      indicesResult[def.id] = idxData;
      tableRows.push({
        Type: 'Index',
        Symbol: def.shortName,
        Ticker: def.ticker,
        Price: `${idxData.value.toFixed(2)}`,
        'Change %': `${idxData.changePercent >= 0 ? '+' : ''}${idxData.changePercent.toFixed(2)}%`,
        'P/E': '—',
        'History Pts': idxData.history.length,
        Status: '✅ OK',
      });
      console.log(`✅ OK (${idxData.value.toFixed(2)})`);
    } catch (err) {
      console.log(`❌ FAILED: ${err.message}`);
      failed.push({ type: 'index', symbol: def.id, error: err.message });
      tableRows.push({
        Type: 'Index',
        Symbol: def.shortName,
        Ticker: def.ticker,
        Price: 'N/A',
        'Change %': 'N/A',
        'P/E': '—',
        'History Pts': 0,
        Status: '❌ FAILED',
      });
    }
    await sleep(350);
  }

  console.log('\n=== FETCH SUMMARY TABLE ===');
  console.table(tableRows);

  const snapshot = {
    meta: {
      source: 'Yahoo Finance (unofficial, via yahoo-finance2)',
      fetchedAt: new Date().toISOString(),
      dataNature: 'delayed-or-end-of-day snapshot',
      stockCount: Object.keys(stocksResult).length,
      indexCount: Object.keys(indicesResult).length,
      failed: failed.map((f) => f.symbol),
      replaced: {
        TATAMOTORS: {
          requested: 'TATAMOTORS.NS',
          used: 'TMCV.NS',
          reason: 'Demerger of Tata Motors on NSE into TMCV.NS (commercial) & TMPV.NS (passenger)',
        },
      },
    },
    stocks: stocksResult,
    indices: indicesResult,
  };

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(snapshot, null, 2), 'utf-8');

  console.log(`\n🎉 Market snapshot written successfully to:`);
  console.log(`   ${outputPath}`);
  console.log(`   Stocks: ${Object.keys(stocksResult).length}/16 loaded`);
  console.log(`   Indices: ${Object.keys(indicesResult).length}/4 loaded`);
  console.log(`   Failed count: ${failed.length}`);
}

main().catch((err) => {
  console.error('\n💥 Fatal fetch error:', err);
  process.exit(1);
});
