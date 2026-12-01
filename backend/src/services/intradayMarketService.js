/**
 * Intraday Market Data & NSE Session Service (`backend/src/services/intradayMarketService.js`)
 *
 * Purpose:
 *   Provides OHLCV intraday candles (1m, 5m, 15m) for the Indian NSE trading session
 *   (09:15 AM to 03:30 PM IST, Asia/Kolkata) with strict input validation, weekend &
 *   NSE holiday awareness, and transparent data provenance:
 *     - Attempts to fetch real/delayed intraday candles from Yahoo Finance chart API.
 *     - When live intraday data is unavailable (offline, market closed/holiday, or
 *       Yahoo rate limit), falls back to a deterministic, chronologically consistent
 *       SIMULATED intraday generator anchored to the stock's actual NSE snapshot
 *       (open, dayHigh, dayLow, current price, previousClose).
 *     - 5m and 15m candles are aggregated directly from the 1m series so OHLC values
 *       remain 100% consistent across all interval selections.
 */

import { getStockBySymbol } from './marketData.js';

export const ALLOWED_INTERVALS = ['1m', '5m', '15m'];
export const IST_TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const SESSION_OPEN_MINUTES = 9 * 60 + 15; // 09:15 IST
const SESSION_CLOSE_MINUTES = 15 * 60 + 30; // 15:30 IST
const SESSION_TOTAL_MINUTES = SESSION_CLOSE_MINUTES - SESSION_OPEN_MINUTES; // 375 minutes

/**
 * Major NSE Equity Market Holidays (YYYY-MM-DD in IST) for 2025–2026.
 * Used to detect non-trading days and roll back to the latest valid NSE session.
 */
const NSE_HOLIDAYS = new Map([
  ['2025-02-26', 'Mahashivratri'],
  ['2025-03-14', 'Holi'],
  ['2025-03-31', 'Id-Ul-Fitr (Ramzan Id)'],
  ['2025-04-10', 'Shri Mahavir Jayanti'],
  ['2025-04-14', 'Dr. Baba Saheb Ambedkar Jayanti'],
  ['2025-04-18', 'Good Friday'],
  ['2025-05-01', 'Maharashtra Day'],
  ['2025-08-15', 'Independence Day'],
  ['2025-08-27', 'Ganesh Chaturthi'],
  ['2025-10-02', 'Mahatma Gandhi Jayanti / Dussehra'],
  ['2025-10-21', 'Diwali Laxmi Pujan'],
  ['2025-10-22', 'Diwali-Balipratipada'],
  ['2025-11-05', 'Prakash Gurpurb Sri Guru Nanak Dev'],
  ['2025-12-25', 'Christmas'],
  ['2026-01-26', 'Republic Day'],
  ['2026-03-03', 'Holi'],
  ['2026-03-26', 'Shri Ram Navami'],
  ['2026-03-31', 'Shri Mahavir Jayanti'],
  ['2026-04-03', 'Good Friday'],
  ['2026-04-14', 'Dr. Baba Saheb Ambedkar Jayanti'],
  ['2026-05-01', 'Maharashtra Day'],
  ['2026-08-15', 'Independence Day'],
  ['2026-10-02', 'Mahatma Gandhi Jayanti'],
  ['2026-10-20', 'Dussehra'],
  ['2026-11-09', 'Diwali-Balipratipada'],
  ['2026-11-24', 'Prakash Gurpurb Sri Guru Nanak Dev'],
  ['2026-12-25', 'Christmas'],
]);

// Short-lived in-memory cache for intraday responses (60s TTL)
const intradayCache = new Map();
const CACHE_TTL_MS = 60_000;

function round2(num) {
  return Math.round(Number(num) * 100) / 100;
}

/**
 * Formats a Date into YYYY-MM-DD in Asia/Kolkata (IST).
 */
export function getIstDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Extracts IST calendar components (year, month, day, weekday, hour, minute).
 */
export function getIstParts(date = new Date()) {
  const istMs = date.getTime() + IST_OFFSET_MS;
  const d = new Date(istMs);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    dayOfWeek: d.getUTCDay(), // 0 = Sun, 6 = Sat
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    minutesOfDay: d.getUTCHours() * 60 + d.getUTCMinutes(),
    dateStr: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}`,
  };
}

/**
 * Converts an IST date (YYYY-MM-DD) + minute-of-day (e.g. 555 for 09:15) into a UTC ISO string.
 */
function istMinutesToIso(dateStr, minutesOfDay) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const hh = Math.floor(minutesOfDay / 60);
  const mm = minutesOfDay % 60;
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0, 0) - IST_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

function formatMinutesHHMM(minutesOfDay) {
  const hh = Math.floor(minutesOfDay / 60);
  const mm = minutesOfDay % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/**
 * Checks whether a YYYY-MM-DD IST date is a non-trading day (weekend or NSE holiday).
 */
export function getNonTradingReason(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (dow === 0) return 'Weekend (Sunday — NSE Closed)';
  if (dow === 6) return 'Weekend (Saturday — NSE Closed)';
  if (NSE_HOLIDAYS.has(dateStr)) {
    return `NSE Market Holiday (${NSE_HOLIDAYS.get(dateStr)})`;
  }
  return null;
}

/**
 * Resolves the active or most recent NSE trading session date (YYYY-MM-DD IST),
 * plus whether the market is currently open or closed for a holiday/weekend.
 */
export function resolveNseSessionInfo(now = new Date(), stock = null) {
  const parts = getIstParts(now);
  const todayReason = getNonTradingReason(parts.dateStr);
  const isTradingDay = !todayReason;
  const isMarketOpen =
    isTradingDay &&
    parts.minutesOfDay >= SESSION_OPEN_MINUTES &&
    parts.minutesOfDay <= SESSION_CLOSE_MINUTES;

  // Walk backwards from today (or yesterday if pre-market before 09:15 IST) to find latest valid session
  let candidateMs = Date.UTC(parts.year, parts.month - 1, parts.day);
  if (isTradingDay && parts.minutesOfDay < SESSION_OPEN_MINUTES) {
    candidateMs -= 24 * 60 * 60 * 1000;
  }

  let sessionDate = parts.dateStr;
  for (let guard = 0; guard < 10; guard += 1) {
    const d = new Date(candidateMs);
    const ds = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}`;
    if (!getNonTradingReason(ds)) {
      sessionDate = ds;
      break;
    }
    candidateMs -= 24 * 60 * 60 * 1000;
  }

  // If the stock's snapshot history has a newer/specific latest date, note it for reference
  const latestHistoryDate =
    Array.isArray(stock?.history) && stock.history.length > 0
      ? stock.history[stock.history.length - 1]?.date || null
      : null;

  let marketStatusLabel = 'Market Closed';
  if (isMarketOpen) {
    marketStatusLabel = 'Market Open (NSE Live Session)';
  } else if (todayReason) {
    marketStatusLabel = todayReason;
  } else if (parts.minutesOfDay < SESSION_OPEN_MINUTES) {
    marketStatusLabel = 'Pre-Market (Opens 09:15 IST)';
  } else {
    marketStatusLabel = 'Post-Market (Closed 15:30 IST)';
  }

  return {
    todayIst: parts.dateStr,
    sessionDate,
    latestHistoryDate,
    isTradingDay,
    isMarketOpen,
    holidayReason: todayReason,
    marketStatusLabel,
    sessionWindow: '09:15–15:30 IST',
    timezone: IST_TIMEZONE,
  };
}

/**
 * Deterministic string hash (FNV-1a 32-bit) + Mulberry32 PRNG.
 * Guarantees the same (symbol, sessionDate) ALWAYS generates identical intraday candles.
 */
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates deterministic, chronologically consistent 1-minute OHLCV candles
 * for the NSE 09:15–15:30 IST session anchored to the stock's real snapshot OHLC.
 */
export function generateDeterministic1mCandles(stock, sessionDate) {
  const symbol = stock.symbol;
  const targetClose = round2(stock.price);
  const prevClose = round2(stock.prevClose ?? stock.previousClose ?? targetClose);

  // Determine realistic session open/high/low anchors from snapshot
  const latestBar =
    Array.isArray(stock.history) && stock.history.length > 0
      ? stock.history[stock.history.length - 1]
      : null;

  const sessionOpen = round2(
    typeof stock.open === 'number' && stock.open > 0
      ? stock.open
      : typeof latestBar?.open === 'number' && latestBar.open > 0
        ? latestBar.open
        : prevClose
  );

  const rawHigh =
    typeof stock.dayHigh === 'number' && stock.dayHigh > 0
      ? stock.dayHigh
      : Math.max(sessionOpen, targetClose) * 1.008;
  const rawLow =
    typeof stock.dayLow === 'number' && stock.dayLow > 0
      ? stock.dayLow
      : Math.min(sessionOpen, targetClose) * 0.992;

  const sessionHigh = round2(Math.max(rawHigh, sessionOpen, targetClose));
  const sessionLow = round2(Math.min(rawLow, sessionOpen, targetClose));
  const sessionRange = Math.max(sessionHigh - sessionLow, targetClose * 0.004);

  const rng = createMulberry32(hashSeed(`${symbol}::${sessionDate}::NSE_1M_V1`));
  const steps = SESSION_TOTAL_MINUTES; // 375 one-minute candles: 09:15 to 15:29

  // Build a Brownian-bridge price path from sessionOpen (t=0) to targetClose (t=steps)
  // with subtle intraday regime waves so the chart looks like real NSE price action.
  const rawWalk = new Array(steps + 1).fill(0);
  const stepSigma = Math.max(sessionRange * 0.055, targetClose * 0.0007);
  const wavePhase1 = rng() * Math.PI * 2;
  const wavePhase2 = rng() * Math.PI * 2;

  for (let i = 1; i <= steps; i += 1) {
    // Box-Muller approximate normal from 3 uniform samples
    const z = (rng() + rng() + rng() - 1.5) * 1.15;
    const u = i / steps;
    // Slightly higher volatility at open (09:15–10:00) and close (14:45–15:30)
    const intradayVolMult = 1 + 0.45 * Math.exp(-u * 8) + 0.35 * Math.exp(-(1 - u) * 8);
    const wave =
      Math.sin(u * Math.PI * 2.5 + wavePhase1) * stepSigma * 0.12 +
      Math.cos(u * Math.PI * 5 + wavePhase2) * stepSigma * 0.07;
    rawWalk[i] = rawWalk[i - 1] + z * stepSigma * intradayVolMult + wave;
  }

  // Bridge adjustment so path starts exactly at sessionOpen and ends exactly at targetClose
  const driftEnd = rawWalk[steps];
  const prices = new Array(steps + 1);
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const bridged = sessionOpen + (targetClose - sessionOpen) * t + (rawWalk[i] - driftEnd * t);
    // Soft-clamp within [sessionLow, sessionHigh]
    const clamped = Math.min(sessionHigh, Math.max(sessionLow, bridged));
    prices[i] = round2(clamped);
  }
  prices[0] = sessionOpen;
  prices[steps] = targetClose;

  // Base per-minute volume scaled to stock price tier (realistic NSE large-cap volume)
  const baseVol = Math.max(1200, Math.round(18000000 / Math.max(targetClose, 100)));

  const candles = [];
  for (let i = 0; i < steps; i += 1) {
    const startMin = SESSION_OPEN_MINUTES + i;
    const open = prices[i];
    const close = prices[i + 1];
    const bodyMax = Math.max(open, close);
    const bodyMin = Math.min(open, close);
    const bodySize = Math.abs(close - open);

    // Generate realistic upper & lower wicks bounded by sessionHigh / sessionLow
    const wickScale = Math.max(bodySize * 0.85, sessionRange * 0.028);
    const high = round2(Math.min(sessionHigh, bodyMax + rng() * wickScale));
    const low = round2(Math.max(sessionLow, bodyMin - rng() * wickScale));

    // U-shaped intraday NSE volume profile (heavier near open & close, quieter midday)
    const u = i / steps;
    const uShape = 0.65 + 1.15 * Math.pow(2 * u - 1, 2);
    const moveBoost = 1 + Math.min(2.2, (bodySize / Math.max(sessionRange, 1)) * 14);
    const volume = Math.max(100, Math.round(baseVol * uShape * moveBoost * (0.65 + rng() * 0.75)));

    candles.push({
      timestamp: istMinutesToIso(sessionDate, startMin),
      timeIst: formatMinutesHHMM(startMin),
      endTimeIst: formatMinutesHHMM(startMin + 1),
      open,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      close,
      volume,
    });
  }

  return candles;
}

/**
 * Aggregates 1-minute candles into 5m or 15m candles while preserving exact OHLCV semantics:
 *   open   = first candle's open
 *   high   = max(high) across bucket
 *   low    = min(low) across bucket
 *   close  = last candle's close
 *   volume = sum(volume) across bucket
 */
export function aggregateCandles(candles1m, intervalMinutes) {
  if (intervalMinutes <= 1) return candles1m;
  const aggregated = [];

  for (let i = 0; i < candles1m.length; i += intervalMinutes) {
    const slice = candles1m.slice(i, i + intervalMinutes);
    if (slice.length === 0) continue;

    const first = slice[0];
    const last = slice[slice.length - 1];
    let high = first.high;
    let low = first.low;
    let volume = 0;

    for (const c of slice) {
      if (c.high > high) high = c.high;
      if (c.low < low) low = c.low;
      volume += c.volume;
    }

    aggregated.push({
      timestamp: first.timestamp,
      timeIst: first.timeIst,
      endTimeIst: last.endTimeIst,
      open: round2(first.open),
      high: round2(high),
      low: round2(low),
      close: round2(last.close),
      volume: Math.round(volume),
    });
  }

  return aggregated;
}

/**
 * Attempts to fetch real intraday OHLCV candles from Yahoo Finance's public chart endpoint.
 * Filters candles strictly to the latest NSE trading session (09:15–15:30 IST).
 * Returns null cleanly if offline, rate-limited, or insufficient candles.
 */
async function tryFetchYahooIntraday(stock, interval) {
  // Keep unit/integration tests fast and deterministic without external network flakiness
  if (process.env.NODE_ENV === 'test' || process.env.DISABLE_LIVE_INTRADAY === '1') {
    return null;
  }

  const ticker = stock.yahooTicker || `${stock.symbol}.NS`;
  const range = interval === '1m' ? '1d' : '5d';
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    ticker
  )}?interval=${encodeURIComponent(interval)}&range=${range}&includePrePost=false`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; InvestraAI/1.0)',
      },
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const json = await res.json();
    const result = json?.chart?.result?.[0];
    const timestamps = result?.timestamp;
    const quote = result?.indicators?.quote?.[0];
    if (!Array.isArray(timestamps) || !quote || timestamps.length < 5) return null;

    const intervalMinutes = Number.parseInt(interval, 10) || 5;
    const byDate = new Map();

    for (let i = 0; i < timestamps.length; i += 1) {
      const tsSec = timestamps[i];
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i] ?? 0;

      if (
        typeof tsSec !== 'number' ||
        typeof o !== 'number' ||
        typeof h !== 'number' ||
        typeof l !== 'number' ||
        typeof c !== 'number' ||
        !Number.isFinite(o) ||
        !Number.isFinite(h) ||
        !Number.isFinite(l) ||
        !Number.isFinite(c)
      ) {
        continue;
      }

      const dateObj = new Date(tsSec * 1000);
      const parts = getIstParts(dateObj);
      if (
        parts.minutesOfDay < SESSION_OPEN_MINUTES ||
        parts.minutesOfDay > SESSION_CLOSE_MINUTES
      ) {
        continue;
      }

      const list = byDate.get(parts.dateStr) || [];
      list.push({
        timestamp: dateObj.toISOString(),
        timeIst: formatMinutesHHMM(parts.minutesOfDay),
        endTimeIst: formatMinutesHHMM(
          Math.min(SESSION_CLOSE_MINUTES, parts.minutesOfDay + intervalMinutes)
        ),
        open: round2(o),
        high: round2(Math.max(h, o, c)),
        low: round2(Math.min(l, o, c)),
        close: round2(c),
        volume: Math.max(0, Math.round(Number(v) || 0)),
      });
      byDate.set(parts.dateStr, list);
    }

    const sortedDates = Array.from(byDate.keys()).sort();
    if (sortedDates.length === 0) return null;

    const latestDate = sortedDates[sortedDates.length - 1];
    const latestCandles = byDate.get(latestDate);
    if (!latestCandles || latestCandles.length < 5) return null;

    return {
      sessionDate: latestDate,
      candles: latestCandles,
    };
  } catch {
    return null;
  }
}

/**
 * Main entry point: returns validated intraday OHLCV candle payload for a given NSE stock & interval.
 */
export async function getIntradayCandles(rawSymbol, rawInterval = '5m') {
  const symbol = typeof rawSymbol === 'string' ? rawSymbol.trim().toUpperCase() : '';
  const interval = typeof rawInterval === 'string' ? rawInterval.trim().toLowerCase() : '5m';

  if (!symbol) {
    return { ok: false, status: 400, error: 'Stock symbol is required.' };
  }
  if (!ALLOWED_INTERVALS.includes(interval)) {
    return {
      ok: false,
      status: 400,
      error: `Invalid interval "${rawInterval}". Supported intervals: ${ALLOWED_INTERVALS.join(', ')}.`,
    };
  }

  const stock = getStockBySymbol(symbol);
  if (!stock) {
    return {
      ok: false,
      status: 404,
      error: `Stock symbol "${symbol}" was not found in the supported NSE universe.`,
    };
  }

  const cacheKey = `${symbol}:${interval}`;
  const cached = intradayCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return cached.payload;
  }

  const sessionInfo = resolveNseSessionInfo(new Date(), stock);
  const intervalMinutes = Number.parseInt(interval, 10);

  let candles = null;
  let sessionDate = sessionInfo.sessionDate;
  let dataMode = 'SIMULATED';
  let dataSourceLabel = 'SIMULATED · Deterministic NSE Session';

  const yahooResult = await tryFetchYahooIntraday(stock, interval);
  if (yahooResult && yahooResult.candles.length >= 5) {
    candles = yahooResult.candles;
    sessionDate = yahooResult.sessionDate;
    if (sessionInfo.isMarketOpen && yahooResult.sessionDate === sessionInfo.todayIst) {
      dataMode = 'DELAYED';
      dataSourceLabel = 'DELAYED · Yahoo Finance NSE Intraday';
    } else {
      dataMode = 'HISTORICAL';
      dataSourceLabel = `HISTORICAL · Yahoo Finance (${yahooResult.sessionDate})`;
    }
  } else {
    const candles1m = generateDeterministic1mCandles(stock, sessionDate);
    candles = aggregateCandles(candles1m, intervalMinutes);
    dataMode = 'SIMULATED';
    dataSourceLabel = 'SIMULATED · Deterministic NSE Session';
  }

  const firstCandle = candles[0];
  const lastCandle = candles[candles.length - 1];
  const sessionOpen = firstCandle ? firstCandle.open : round2(stock.open ?? stock.price);
  const currentPrice = lastCandle ? lastCandle.close : round2(stock.price);
  const prevClose = round2(stock.prevClose ?? sessionOpen);
  const dayHigh = candles.reduce((m, c) => Math.max(m, c.high), sessionOpen);
  const dayLow = candles.reduce((m, c) => Math.min(m, c.low), sessionOpen);
  const change = round2(currentPrice - prevClose);
  const changePercent = prevClose > 0 ? round2((change / prevClose) * 100) : 0;

  const payload = {
    ok: true,
    symbol: stock.symbol,
    name: stock.name || stock.symbol,
    sector: stock.sector || 'Other',
    interval,
    intervalMinutes,
    timezone: IST_TIMEZONE,
    sessionDate,
    sessionWindow: sessionInfo.sessionWindow,
    isTradingDay: sessionInfo.isTradingDay,
    isMarketOpen: sessionInfo.isMarketOpen,
    holidayReason: sessionInfo.holidayReason,
    marketStatusLabel: sessionInfo.marketStatusLabel,
    dataMode, // 'REAL' | 'DELAYED' | 'HISTORICAL' | 'SIMULATED'
    dataSourceLabel,
    prevClose,
    open: round2(sessionOpen),
    currentPrice: round2(currentPrice),
    dayHigh: round2(dayHigh),
    dayLow: round2(dayLow),
    change,
    changePercent,
    candleCount: candles.length,
    candles,
  };

  intradayCache.set(cacheKey, { cachedAt: Date.now(), payload });
  return payload;
}

/**
 * Synchronous deterministic 1m/5m/15m candle helper used by portfolio intraday valuation
 * when evaluating multiple held stocks across the same trading session.
 */
export function getDeterministicCandlesForStock(stock, interval = '5m', sessionDate = null) {
  const info = resolveNseSessionInfo(new Date(), stock);
  const targetDate = sessionDate || info.sessionDate;
  const intervalMinutes = Number.parseInt(interval, 10) || 5;
  const candles1m = generateDeterministic1mCandles(stock, targetDate);
  return {
    sessionDate: targetDate,
    sessionInfo: info,
    candles: aggregateCandles(candles1m, intervalMinutes),
  };
}
