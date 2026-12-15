/**
 * Current-Day Intraday Market Data & Delay Service (`backend/src/services/intradayMarketService.js`)
 *
 * Purpose:
 *   Provides CURRENT TRADING DAY OHLCV intraday candles (1m, 5m, 15m) for the Indian NSE
 *   trading session (09:15 AM to 03:30 PM IST, Asia/Kolkata) with:
 *     1. Strict current-day enforcement:
 *        - Fetches today's intraday candles from Yahoo Finance (`v8/finance/chart`, range=1d).
 *        - Filters candles strictly to `todayIst` (Asia/Kolkata) from 09:15 AM IST up to
 *          the latest available candle timestamp.
 *        - NEVER displays previous-day candles as today's data.
 *        - If today's data is unavailable (pre-market, weekend, NSE holiday, or API error),
 *          explicitly returns `todayDataAvailable: false` and `candles: []` with a clear
 *          "Today's market data unavailable" message.
 *     2. Dynamic Market Data Delay calculation:
 *        - Data Delay = Current IST Time - Latest Available Market Data Timestamp
 *        - Calculated dynamically from actual timestamps on every request (never hardcoded).
 *        - Returns "Delay unknown" if the provider does not return a valid timestamp.
 *     3. Honest Data Provenance:
 *        - Distinguishes DELAYED, HISTORICAL, SIMULATED (opt-in only), and UNAVAILABLE.
 *        - Never labels delayed Yahoo Finance data as REAL-TIME.
 */

import { getStockBySymbol } from './marketData.js';

export const ALLOWED_INTERVALS = ['1m', '5m', '15m'];
export const IST_TIMEZONE = 'Asia/Kolkata';
export const DATA_PROVIDER_NAME = 'Yahoo Finance (NSE / NSI)';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const SESSION_OPEN_MINUTES = 9 * 60 + 15; // 09:15 IST
const SESSION_CLOSE_MINUTES = 15 * 60 + 30; // 15:30 IST
const SESSION_TOTAL_MINUTES = SESSION_CLOSE_MINUTES - SESSION_OPEN_MINUTES; // 375 minutes

/**
 * Major NSE Equity Market Holidays (YYYY-MM-DD in IST) for 2025–2026.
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

// Short cache (20s) for raw Yahoo Finance responses so delay is still recalculated dynamically on every request
const rawYahooCache = new Map();
const RAW_CACHE_TTL_MS = 20_000;

function round2(num) {
  return Math.round(Number(num) * 100) / 100;
}

function round1(num) {
  return Math.round(Number(num) * 10) / 10;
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
 * Formats a Date into exact human-readable IST date & time (e.g. "02 Dec 2026, 09:20:15 IST").
 */
export function formatIstDateTime(date = new Date()) {
  if (!date) return null;
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const formatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d);
  return `${formatted} IST`;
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
 * Resolves the current NSE market status in Asia/Kolkata (IST).
 */
export function resolveNseSessionInfo(now = new Date(), stock = null) {
  const parts = getIstParts(now);
  const todayReason = getNonTradingReason(parts.dateStr);
  const isTradingDay = !todayReason;
  const isPreMarket = isTradingDay && parts.minutesOfDay < SESSION_OPEN_MINUTES;
  const isPostMarket = isTradingDay && parts.minutesOfDay > SESSION_CLOSE_MINUTES;
  const isMarketOpen =
    isTradingDay &&
    parts.minutesOfDay >= SESSION_OPEN_MINUTES &&
    parts.minutesOfDay <= SESSION_CLOSE_MINUTES;

  // Latest valid trading date (used only for reference metadata / portfolio historical alignment)
  let candidateMs = Date.UTC(parts.year, parts.month - 1, parts.day);
  if (isPreMarket) {
    candidateMs -= 24 * 60 * 60 * 1000;
  }

  let latestValidTradingDate = parts.dateStr;
  for (let guard = 0; guard < 10; guard += 1) {
    const d = new Date(candidateMs);
    const ds = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}`;
    if (!getNonTradingReason(ds)) {
      latestValidTradingDate = ds;
      break;
    }
    candidateMs -= 24 * 60 * 60 * 1000;
  }

  const latestHistoryDate =
    Array.isArray(stock?.history) && stock.history.length > 0
      ? stock.history[stock.history.length - 1]?.date || null
      : null;

  let marketStatusDetail = 'Post-Market (Closed at 15:30 IST)';
  if (isMarketOpen) {
    marketStatusDetail = 'NSE Live Session (09:15–15:30 IST)';
  } else if (todayReason) {
    marketStatusDetail = todayReason;
  } else if (isPreMarket) {
    marketStatusDetail = 'Pre-Market (NSE opens at 09:15 IST)';
  }

  return {
    todayIst: parts.dateStr,
    minutesOfDay: parts.minutesOfDay,
    sessionDate: latestValidTradingDate,
    latestHistoryDate,
    isTradingDay,
    isPreMarket,
    isPostMarket,
    isMarketOpen,
    marketStatus: isMarketOpen ? 'OPEN' : 'CLOSED',
    holidayReason: todayReason,
    marketStatusLabel: marketStatusDetail,
    sessionWindow: '09:15–15:30 IST',
    timezone: IST_TIMEZONE,
  };
}

/**
 * Dynamically calculates exact market data delay from real timestamps:
 *   Data Delay = Current IST Time - Latest Available Market Data Timestamp
 * Never hardcodes a static delay (e.g. 15 min).
 */
export function computeDynamicDelay(nowDate, latestTimestampIso, isMarketOpen) {
  if (!latestTimestampIso) {
    return {
      dataDelayMinutes: null,
      dataDelaySeconds: null,
      dataDelayLabel: 'Delay unknown',
    };
  }

  const latestDate = new Date(latestTimestampIso);
  if (Number.isNaN(latestDate.getTime())) {
    return {
      dataDelayMinutes: null,
      dataDelaySeconds: null,
      dataDelayLabel: 'Delay unknown',
    };
  }

  const diffMs = Math.max(0, nowDate.getTime() - latestDate.getTime());
  const delaySeconds = Math.round(diffMs / 1000);
  const delayMinutes = round1(diffMs / 60000);

  let label;
  if (!isMarketOpen) {
    label = `${delayMinutes} min since latest trade (Market Closed)`;
  } else if (delayMinutes < 1) {
    label = `< 1 min (${delaySeconds}s)`;
  } else {
    label = `${delayMinutes} min`;
  }

  return {
    dataDelayMinutes: delayMinutes,
    dataDelaySeconds: delaySeconds,
    dataDelayLabel: label,
  };
}

/**
 * Deterministic string hash (FNV-1a 32-bit) + Mulberry32 PRNG.
 * Used ONLY when simulated mode is explicitly requested or for multi-stock portfolio curves.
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
 * Generates deterministic 1-minute OHLCV candles for simulated preview mode only.
 */
export function generateDeterministic1mCandles(stock, sessionDate) {
  const symbol = stock.symbol;
  const targetClose = round2(stock.price);
  const prevClose = round2(stock.prevClose ?? stock.previousClose ?? targetClose);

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
  const steps = SESSION_TOTAL_MINUTES;

  const rawWalk = new Array(steps + 1).fill(0);
  const stepSigma = Math.max(sessionRange * 0.055, targetClose * 0.0007);
  const wavePhase1 = rng() * Math.PI * 2;
  const wavePhase2 = rng() * Math.PI * 2;

  for (let i = 1; i <= steps; i += 1) {
    const z = (rng() + rng() + rng() - 1.5) * 1.15;
    const u = i / steps;
    const intradayVolMult = 1 + 0.45 * Math.exp(-u * 8) + 0.35 * Math.exp(-(1 - u) * 8);
    const wave =
      Math.sin(u * Math.PI * 2.5 + wavePhase1) * stepSigma * 0.12 +
      Math.cos(u * Math.PI * 5 + wavePhase2) * stepSigma * 0.07;
    rawWalk[i] = rawWalk[i - 1] + z * stepSigma * intradayVolMult + wave;
  }

  const driftEnd = rawWalk[steps];
  const prices = new Array(steps + 1);
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const bridged = sessionOpen + (targetClose - sessionOpen) * t + (rawWalk[i] - driftEnd * t);
    prices[i] = round2(Math.min(sessionHigh, Math.max(sessionLow, bridged)));
  }
  prices[0] = sessionOpen;
  prices[steps] = targetClose;

  const baseVol = Math.max(1200, Math.round(18000000 / Math.max(targetClose, 100)));

  const candles = [];
  for (let i = 0; i < steps; i += 1) {
    const startMin = SESSION_OPEN_MINUTES + i;
    const open = prices[i];
    const close = prices[i + 1];
    const bodyMax = Math.max(open, close);
    const bodyMin = Math.min(open, close);
    const bodySize = Math.abs(close - open);

    const wickScale = Math.max(bodySize * 0.85, sessionRange * 0.028);
    const high = round2(Math.min(sessionHigh, bodyMax + rng() * wickScale));
    const low = round2(Math.max(sessionLow, bodyMin - rng() * wickScale));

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
 * Fetches CURRENT TRADING DAY intraday OHLCV candles from Yahoo Finance (`v8/finance/chart`).
 * Strictly filters candles to `todayIst` (Asia/Kolkata) from 09:15 AM IST up to latest candle.
 * Never returns previous-day candles as today's candles.
 */
async function fetchYahooCurrentDayIntraday(stock, interval, todayIst, { bypassCache = false } = {}) {
  if (process.env.NODE_ENV === 'test' || process.env.DISABLE_LIVE_INTRADAY === '1') {
    return { ok: false, reason: 'live_disabled_in_test', fetchedAtIso: new Date().toISOString() };
  }

  const cacheKey = `${stock.symbol}:${interval}:${todayIst}`;
  const cached = rawYahooCache.get(cacheKey);
  if (!bypassCache && cached && Date.now() - cached.cachedAt < RAW_CACHE_TTL_MS) {
    return cached.result;
  }

  const ticker = stock.yahooTicker || `${stock.symbol}.NS`;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    ticker
  )}?interval=${encodeURIComponent(interval)}&range=1d&includePrePost=false`;

  const fetchedAtIso = new Date().toISOString();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; InvestraAI/1.0)',
      },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        ok: false,
        reason: `provider_http_${res.status}`,
        error: `Yahoo Finance returned HTTP ${res.status}`,
        fetchedAtIso,
      };
    }

    const json = await res.json();
    const chartResult = json?.chart?.result?.[0];
    const meta = chartResult?.meta || {};
    const timestamps = chartResult?.timestamp || [];
    const quote = chartResult?.indicators?.quote?.[0] || {};

    const regularMarketTimeIso =
      typeof meta.regularMarketTime === 'number' && Number.isFinite(meta.regularMarketTime)
        ? new Date(meta.regularMarketTime * 1000).toISOString()
        : null;
    const regularMarketDateIst = regularMarketTimeIso
      ? getIstParts(new Date(regularMarketTimeIso)).dateStr
      : null;

    const intervalMinutes = Number.parseInt(interval, 10) || 5;
    const todayCandles = [];
    const seenDates = new Set();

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
      seenDates.add(parts.dateStr);

      // STRICT CURRENT-DAY FILTER: Only accept candles from todayIst within 09:15–15:30 IST
      if (parts.dateStr !== todayIst) continue;
      if (
        parts.minutesOfDay < SESSION_OPEN_MINUTES ||
        parts.minutesOfDay > SESSION_CLOSE_MINUTES
      ) {
        continue;
      }

      todayCandles.push({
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
    }

    const sortedSeenDates = Array.from(seenDates).sort();
    const providerLatestSessionDate =
      sortedSeenDates.length > 0 ? sortedSeenDates[sortedSeenDates.length - 1] : null;

    const result = {
      ok: true,
      fetchedAtIso,
      candles: todayCandles,
      providerLatestSessionDate,
      regularMarketPrice:
        typeof meta.regularMarketPrice === 'number' && Number.isFinite(meta.regularMarketPrice)
          ? round2(meta.regularMarketPrice)
          : null,
      previousClose:
        typeof meta.chartPreviousClose === 'number' && Number.isFinite(meta.chartPreviousClose)
          ? round2(meta.chartPreviousClose)
          : typeof meta.previousClose === 'number' && Number.isFinite(meta.previousClose)
            ? round2(meta.previousClose)
            : null,
      regularMarketTimeIso,
      regularMarketDateIst,
      exchangeName: meta.fullExchangeName || meta.exchangeName || 'NSE',
      providerMarketState: meta.marketState || null,
    };

    rawYahooCache.set(cacheKey, { cachedAt: Date.now(), result });
    return result;
  } catch (err) {
    return {
      ok: false,
      reason: err?.name === 'AbortError' ? 'provider_timeout' : 'provider_network_error',
      error: err?.message || 'Unable to reach Yahoo Finance',
      fetchedAtIso,
    };
  }
}

/**
 * Main entry point: returns current-trading-day intraday OHLCV candle payload
 * with dynamic Market Data Delay calculation and transparent provenance.
 *
 * Options:
 *   - mode: 'live' (default — strictly current-day exchange data, never fakes old/simulated data as today)
 *           'simulated' (explicit opt-in deterministic preview, clearly labeled SIMULATED)
 *   - refresh: boolean (bypass 20s cache)
 */
export async function getIntradayCandles(
  rawSymbol,
  rawInterval = '5m',
  { mode = 'live', refresh = false } = {}
) {
  const symbol = typeof rawSymbol === 'string' ? rawSymbol.trim().toUpperCase() : '';
  const interval = typeof rawInterval === 'string' ? rawInterval.trim().toLowerCase() : '5m';
  const normalizedMode = typeof mode === 'string' ? mode.trim().toLowerCase() : 'live';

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

  const now = new Date();
  const nowIso = now.toISOString();
  const currentTimeIst = formatIstDateTime(now);
  const sessionInfo = resolveNseSessionInfo(now, stock);
  const intervalMinutes = Number.parseInt(interval, 10);

  // Explicit opt-in deterministic simulation preview (never mixed with actual exchange data)
  if (normalizedMode === 'simulated') {
    const candles1m = generateDeterministic1mCandles(stock, sessionInfo.sessionDate);
    const allCandles = aggregateCandles(candles1m, intervalMinutes);
    // If today is an open trading day, slice simulated candles up to current IST minute
    const candles =
      sessionInfo.isMarketOpen && sessionInfo.sessionDate === sessionInfo.todayIst
        ? allCandles.filter((c) => {
            const parts = getIstParts(new Date(c.timestamp));
            return parts.minutesOfDay <= sessionInfo.minutesOfDay;
          })
        : allCandles;

    const first = candles[0];
    const last = candles[candles.length - 1];
    const sessionOpen = first ? first.open : round2(stock.open ?? stock.price);
    const currentPrice = last ? last.close : round2(stock.price);
    const prevClose = round2(stock.prevClose ?? sessionOpen);
    const dayHigh = candles.reduce((m, c) => Math.max(m, c.high), sessionOpen);
    const dayLow = candles.reduce((m, c) => Math.min(m, c.low), sessionOpen);
    const change = round2(currentPrice - prevClose);
    const changePercent = prevClose > 0 ? round2((change / prevClose) * 100) : 0;

    return {
      ok: true,
      symbol: stock.symbol,
      name: stock.name || stock.symbol,
      sector: stock.sector || 'Other',
      interval,
      intervalMinutes,
      timezone: IST_TIMEZONE,
      todayIst: sessionInfo.todayIst,
      sessionDate: sessionInfo.sessionDate,
      sessionWindow: sessionInfo.sessionWindow,
      isTradingDay: sessionInfo.isTradingDay,
      isMarketOpen: sessionInfo.isMarketOpen,
      marketStatus: sessionInfo.marketStatus,
      holidayReason: sessionInfo.holidayReason,
      marketStatusLabel: sessionInfo.marketStatusLabel,
      todayDataAvailable: true,
      unavailableMessage: null,
      dataMode: 'SIMULATED',
      dataSourceLabel: 'SIMULATED · Deterministic Preview (Not Exchange Data)',
      providerName: 'Investra Deterministic Simulator (Not Exchange Data)',
      marketDataStatus: {
        dataType: 'SIMULATED',
        providerName: 'Investra Deterministic Simulator (Not Exchange Data)',
        marketStatus: sessionInfo.marketStatus,
        marketStatusDetail: sessionInfo.marketStatusLabel,
        currentTimeIst,
        lastUpdatedIso: nowIso,
        lastUpdatedIst: currentTimeIst,
        latestCandleTimestampIso: last?.timestamp || null,
        latestCandleTimeIst: last ? `${last.timeIst} IST (${sessionInfo.sessionDate})` : null,
        latestMarketTimestampIso: null,
        dataDelayMinutes: null,
        dataDelaySeconds: null,
        dataDelayLabel: 'N/A (Simulated Data)',
        todayDataAvailable: true,
        isSimulated: true,
      },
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
  }

  // LIVE / CURRENT-TRADING-DAY MODE:
  // If today is a weekend or NSE holiday, explicitly report Today's market data unavailable
  if (!sessionInfo.isTradingDay) {
    const unavailableMessage = `Today's market data unavailable — ${sessionInfo.holidayReason}.`;
    return {
      ok: true,
      symbol: stock.symbol,
      name: stock.name || stock.symbol,
      sector: stock.sector || 'Other',
      interval,
      intervalMinutes,
      timezone: IST_TIMEZONE,
      todayIst: sessionInfo.todayIst,
      sessionDate: sessionInfo.todayIst,
      previousSessionDate: sessionInfo.sessionDate,
      sessionWindow: sessionInfo.sessionWindow,
      isTradingDay: false,
      isMarketOpen: false,
      marketStatus: 'CLOSED',
      holidayReason: sessionInfo.holidayReason,
      marketStatusLabel: sessionInfo.marketStatusLabel,
      todayDataAvailable: false,
      unavailableMessage,
      dataMode: 'UNAVAILABLE',
      dataSourceLabel: `UNAVAILABLE · ${sessionInfo.holidayReason}`,
      providerName: DATA_PROVIDER_NAME,
      marketDataStatus: {
        dataType: 'UNAVAILABLE',
        providerName: DATA_PROVIDER_NAME,
        marketStatus: 'CLOSED',
        marketStatusDetail: sessionInfo.marketStatusLabel,
        currentTimeIst,
        lastUpdatedIso: nowIso,
        lastUpdatedIst: currentTimeIst,
        latestCandleTimestampIso: null,
        latestCandleTimeIst: null,
        latestMarketTimestampIso: null,
        dataDelayMinutes: null,
        dataDelaySeconds: null,
        dataDelayLabel: 'Market Closed',
        todayDataAvailable: false,
        isSimulated: false,
      },
      prevClose: round2(stock.prevClose ?? stock.price),
      open: null,
      currentPrice: round2(stock.price),
      dayHigh: null,
      dayLow: null,
      change: round2(stock.change ?? 0),
      changePercent: round2(stock.changePercent ?? 0),
      candleCount: 0,
      candles: [],
    };
  }

  // Fetch today's actual intraday candles from Yahoo Finance
  const yahoo = await fetchYahooCurrentDayIntraday(stock, interval, sessionInfo.todayIst, {
    bypassCache: refresh,
  });

  // If today's actual candles are available (>= 1 candle dated todayIst from 09:15 IST onward)
  if (yahoo.ok && Array.isArray(yahoo.candles) && yahoo.candles.length > 0) {
    const candles = yahoo.candles;
    const first = candles[0];
    const last = candles[candles.length - 1];

    const sessionOpen = first.open;
    const currentPrice = last.close;
    const prevClose = round2(yahoo.previousClose ?? stock.prevClose ?? sessionOpen);
    const dayHigh = candles.reduce((m, c) => Math.max(m, c.high), sessionOpen);
    const dayLow = candles.reduce((m, c) => Math.min(m, c.low), sessionOpen);
    const change = round2(currentPrice - prevClose);
    const changePercent = prevClose > 0 ? round2((change / prevClose) * 100) : 0;

    // Determine latest actual market timestamp for dynamic delay calculation:
    // Prefer today's regularMarketTime if valid & >= last candle time; otherwise use last candle timestamp.
    const lastCandleMs = new Date(last.timestamp).getTime();
    const regMarketMs =
      yahoo.regularMarketTimeIso && yahoo.regularMarketDateIst === sessionInfo.todayIst
        ? new Date(yahoo.regularMarketTimeIso).getTime()
        : null;
    const latestMarketTimestampIso =
      regMarketMs && regMarketMs >= lastCandleMs ? yahoo.regularMarketTimeIso : last.timestamp;

    const delayInfo = computeDynamicDelay(now, latestMarketTimestampIso, sessionInfo.isMarketOpen);

    // Yahoo Finance NSE intraday feed is DELAYED during market hours and HISTORICAL once closed
    const dataType = sessionInfo.isMarketOpen ? 'DELAYED' : 'HISTORICAL';
    const dataSourceLabel = sessionInfo.isMarketOpen
      ? `DELAYED · ${DATA_PROVIDER_NAME}`
      : `HISTORICAL · ${DATA_PROVIDER_NAME} (${sessionInfo.todayIst} Session)`;

    return {
      ok: true,
      symbol: stock.symbol,
      name: stock.name || stock.symbol,
      sector: stock.sector || 'Other',
      interval,
      intervalMinutes,
      timezone: IST_TIMEZONE,
      todayIst: sessionInfo.todayIst,
      sessionDate: sessionInfo.todayIst,
      sessionWindow: sessionInfo.sessionWindow,
      isTradingDay: true,
      isMarketOpen: sessionInfo.isMarketOpen,
      marketStatus: sessionInfo.marketStatus,
      holidayReason: null,
      marketStatusLabel: sessionInfo.marketStatusLabel,
      todayDataAvailable: true,
      unavailableMessage: null,
      dataMode: dataType,
      dataSourceLabel,
      providerName: DATA_PROVIDER_NAME,
      marketDataStatus: {
        dataType,
        providerName: DATA_PROVIDER_NAME,
        marketStatus: sessionInfo.marketStatus,
        marketStatusDetail: sessionInfo.marketStatusLabel,
        currentTimeIst,
        lastUpdatedIso: yahoo.fetchedAtIso || nowIso,
        lastUpdatedIst: formatIstDateTime(yahoo.fetchedAtIso || nowIso),
        latestCandleTimestampIso: last.timestamp,
        latestCandleTimeIst: `${last.timeIst} IST (${sessionInfo.todayIst})`,
        latestMarketTimestampIso,
        latestMarketTimeIst: formatIstDateTime(latestMarketTimestampIso),
        dataDelayMinutes: delayInfo.dataDelayMinutes,
        dataDelaySeconds: delayInfo.dataDelaySeconds,
        dataDelayLabel: delayInfo.dataDelayLabel,
        todayDataAvailable: true,
        isSimulated: false,
      },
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
  }

  // Otherwise: today's candles are NOT available yet (pre-market, provider error, or no today candles yet).
  // NEVER silently display previous-day candles as today's data!
  let unavailableMessage = "Today's market data unavailable.";
  if (sessionInfo.isPreMarket) {
    unavailableMessage =
      "Today's market data unavailable — NSE is currently in Pre-Market hours (opens at 09:15 AM IST).";
  } else if (!yahoo.ok) {
    unavailableMessage = `Today's market data unavailable — ${
      yahoo.error || 'Could not retrieve intraday candles from Yahoo Finance.'
    }`;
  } else {
    unavailableMessage =
      "Today's market data unavailable — No current-day NSE intraday candles returned yet by Yahoo Finance.";
  }

  // If Yahoo returned a valid today regularMarketTime (e.g., pre-open quote), compute its real delay; else unknown
  const validTodayQuoteTs =
    yahoo.ok && yahoo.regularMarketTimeIso && yahoo.regularMarketDateIst === sessionInfo.todayIst
      ? yahoo.regularMarketTimeIso
      : null;
  const delayInfo = validTodayQuoteTs
    ? computeDynamicDelay(now, validTodayQuoteTs, sessionInfo.isMarketOpen)
    : { dataDelayMinutes: null, dataDelaySeconds: null, dataDelayLabel: 'Delay unknown' };

  return {
    ok: true,
    symbol: stock.symbol,
    name: stock.name || stock.symbol,
    sector: stock.sector || 'Other',
    interval,
    intervalMinutes,
    timezone: IST_TIMEZONE,
    todayIst: sessionInfo.todayIst,
    sessionDate: sessionInfo.todayIst,
    previousSessionDate: yahoo.providerLatestSessionDate || sessionInfo.sessionDate,
    sessionWindow: sessionInfo.sessionWindow,
    isTradingDay: true,
    isMarketOpen: sessionInfo.isMarketOpen,
    marketStatus: sessionInfo.marketStatus,
    holidayReason: null,
    marketStatusLabel: sessionInfo.marketStatusLabel,
    todayDataAvailable: false,
    unavailableMessage,
    dataMode: 'UNAVAILABLE',
    dataSourceLabel: `UNAVAILABLE · ${DATA_PROVIDER_NAME}`,
    providerName: DATA_PROVIDER_NAME,
    marketDataStatus: {
      dataType: 'UNAVAILABLE',
      providerName: DATA_PROVIDER_NAME,
      marketStatus: sessionInfo.marketStatus,
      marketStatusDetail: sessionInfo.marketStatusLabel,
      currentTimeIst,
      lastUpdatedIso: yahoo.fetchedAtIso || nowIso,
      lastUpdatedIst: formatIstDateTime(yahoo.fetchedAtIso || nowIso),
      latestCandleTimestampIso: null,
      latestCandleTimeIst: null,
      latestMarketTimestampIso: validTodayQuoteTs,
      latestMarketTimeIst: validTodayQuoteTs ? formatIstDateTime(validTodayQuoteTs) : null,
      dataDelayMinutes: delayInfo.dataDelayMinutes,
      dataDelaySeconds: delayInfo.dataDelaySeconds,
      dataDelayLabel: delayInfo.dataDelayLabel,
      todayDataAvailable: false,
      isSimulated: false,
    },
    prevClose: round2(yahoo.previousClose ?? stock.prevClose ?? stock.price),
    open: null,
    currentPrice: round2(yahoo.regularMarketPrice ?? stock.price),
    dayHigh: null,
    dayLow: null,
    change: round2(
      (yahoo.regularMarketPrice ?? stock.price) -
        (yahoo.previousClose ?? stock.prevClose ?? stock.price)
    ),
    changePercent:
      (yahoo.previousClose ?? stock.prevClose ?? 0) > 0
        ? round2(
            (((yahoo.regularMarketPrice ?? stock.price) -
              (yahoo.previousClose ?? stock.prevClose)) /
              (yahoo.previousClose ?? stock.prevClose)) *
              100
          )
        : 0,
    candleCount: 0,
    candles: [],
  };
}

/**
 * Resolves the latest authoritative server-side market price for order execution.
 * Never trusts client-supplied prices in production: checks live Yahoo Finance intraday/quote
 * first (with 20s cache), falling back transparently to marketSnapshot.json if unavailable.
 */
export async function getAuthoritativeStockPrice(stock) {
  const fallbackPrice =
    stock && typeof stock.price === 'number' && Number.isFinite(stock.price)
      ? round2(stock.price)
      : null;

  if (!stock || process.env.NODE_ENV === 'test' || process.env.DISABLE_LIVE_INTRADAY === '1') {
    return {
      price: fallbackPrice,
      priceSource: 'NSE Snapshot (marketSnapshot.json)',
      dataType: 'HISTORICAL',
      timestampIso: new Date().toISOString(),
    };
  }

  const now = new Date();
  const sessionInfo = resolveNseSessionInfo(now, stock);
  const yahoo = await fetchYahooCurrentDayIntraday(stock, '1m', sessionInfo.todayIst, {
    bypassCache: false,
  });

  if (yahoo.ok) {
    if (Array.isArray(yahoo.candles) && yahoo.candles.length > 0) {
      const latest = yahoo.candles[yahoo.candles.length - 1];
      return {
        price: round2(latest.close),
        priceSource: DATA_PROVIDER_NAME,
        dataType: sessionInfo.isMarketOpen ? 'DELAYED' : 'HISTORICAL',
        timestampIso: latest.timestamp,
      };
    }
    if (typeof yahoo.regularMarketPrice === 'number' && yahoo.regularMarketPrice > 0) {
      return {
        price: round2(yahoo.regularMarketPrice),
        priceSource: DATA_PROVIDER_NAME,
        dataType: sessionInfo.isMarketOpen ? 'DELAYED' : 'HISTORICAL',
        timestampIso: yahoo.regularMarketTimeIso || yahoo.fetchedAtIso,
      };
    }
  }

  return {
    price: fallbackPrice,
    priceSource: 'NSE Snapshot Fallback (Yahoo Finance Unavailable)',
    dataType: 'HISTORICAL',
    timestampIso: now.toISOString(),
  };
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
