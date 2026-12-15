/**
 * Frontend Intraday & Portfolio Performance Engine (`src/utils/intradayEngine.js`)
 *
 * Purpose:
 *   - Connects to the Investra backend APIs:
 *       1. `GET /api/market/intraday/:symbol?interval=1m|5m|15m`
 *       2. `GET /api/portfolio/performance?timeframe=1D|1W|1M|3M|1Y|ALL&interval=...`
 *   - Provides an identical deterministic client-side fallback for Demo Mode
 *     (unauthenticated localStorage sandbox) or offline resilience, ensuring:
 *       * Same (symbol, sessionDate) ALWAYS yields identical OHLCV candles
 *       * Indian NSE trading session: 09:15 AM – 03:30 PM IST (Asia/Kolkata)
 *       * Clear data provenance: REAL / DELAYED / HISTORICAL / SIMULATED
 */

import { STOCKS } from '../data/stocks.js';
import { apiRequest } from '../services/apiClient.js';

export const ALLOWED_INTERVALS = ['1m', '5m', '15m'];
export const ALLOWED_TIMEFRAMES = ['1D', '1W', '1M', '3M', '1Y', 'ALL'];

const IST_TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const SESSION_OPEN_MINUTES = 9 * 60 + 15; // 09:15 IST
const SESSION_CLOSE_MINUTES = 15 * 60 + 30; // 15:30 IST
const SESSION_TOTAL_MINUTES = SESSION_CLOSE_MINUTES - SESSION_OPEN_MINUTES; // 375 mins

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

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

export function getIstDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function getIstParts(date = new Date()) {
  const d = new Date(date.getTime() + IST_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    dayOfWeek: d.getUTCDay(),
    minutesOfDay: d.getUTCHours() * 60 + d.getUTCMinutes(),
    dateStr: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}`,
  };
}

function getNonTradingReason(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (dow === 0) return 'Weekend (Sunday — NSE Closed)';
  if (dow === 6) return 'Weekend (Saturday — NSE Closed)';
  if (NSE_HOLIDAYS.has(dateStr)) {
    return `NSE Market Holiday (${NSE_HOLIDAYS.get(dateStr)})`;
  }
  return null;
}

export function resolveNseSessionInfo(now = new Date()) {
  const parts = getIstParts(now);
  const todayReason = getNonTradingReason(parts.dateStr);
  const isTradingDay = !todayReason;
  const isMarketOpen =
    isTradingDay &&
    parts.minutesOfDay >= SESSION_OPEN_MINUTES &&
    parts.minutesOfDay <= SESSION_CLOSE_MINUTES;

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

  let marketStatusLabel = 'Post-Market (Closed 15:30 IST)';
  if (isMarketOpen) marketStatusLabel = 'Market Open (NSE Live Session)';
  else if (todayReason) marketStatusLabel = todayReason;
  else if (parts.minutesOfDay < SESSION_OPEN_MINUTES) {
    marketStatusLabel = 'Pre-Market (Opens 09:15 IST)';
  }

  return {
    todayIst: parts.dateStr,
    sessionDate,
    isTradingDay,
    isMarketOpen,
    holidayReason: todayReason,
    marketStatusLabel,
    sessionWindow: '09:15–15:30 IST',
    timezone: IST_TIMEZONE,
  };
}

function istMinutesToIso(dateStr, minutesOfDay) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const hh = Math.floor(minutesOfDay / 60);
  const mm = minutesOfDay % 60;
  return new Date(Date.UTC(y, m - 1, d, hh, mm, 0, 0) - IST_OFFSET_MS).toISOString();
}

function formatMinutesHHMM(minutesOfDay) {
  const hh = Math.floor(minutesOfDay / 60);
  const mm = minutesOfDay % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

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

function generateLocal1mCandles(stock, sessionDate) {
  const targetClose = round2(stock.price);
  const prevClose = round2(stock.previousClose ?? stock.prevClose ?? targetClose);
  const sessionOpen = round2(
    typeof stock.open === 'number' && stock.open > 0 ? stock.open : prevClose
  );
  const sessionHigh = round2(
    Math.max(
      typeof stock.dayHigh === 'number' && stock.dayHigh > 0
        ? stock.dayHigh
        : Math.max(sessionOpen, targetClose) * 1.008,
      sessionOpen,
      targetClose
    )
  );
  const sessionLow = round2(
    Math.min(
      typeof stock.dayLow === 'number' && stock.dayLow > 0
        ? stock.dayLow
        : Math.min(sessionOpen, targetClose) * 0.992,
      sessionOpen,
      targetClose
    )
  );
  const sessionRange = Math.max(sessionHigh - sessionLow, targetClose * 0.004);

  const rng = createMulberry32(hashSeed(`${stock.symbol}::${sessionDate}::NSE_1M_V1`));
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

function aggregateCandles(candles1m, intervalMinutes) {
  if (intervalMinutes <= 1) return candles1m;
  const out = [];
  for (let i = 0; i < candles1m.length; i += intervalMinutes) {
    const slice = candles1m.slice(i, i + intervalMinutes);
    if (!slice.length) continue;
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
    out.push({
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
  return out;
}

function formatIstDateTime(date = new Date()) {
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

export function buildLocalIntradayPayload(symbol, interval = '5m') {
  const stock = STOCKS.find((s) => s.symbol.toUpperCase() === String(symbol).toUpperCase()) || STOCKS[0];
  const now = new Date();
  const nowIso = now.toISOString();
  const currentTimeIst = formatIstDateTime(now);
  const sessionInfo = resolveNseSessionInfo(now);
  const intervalMinutes = Number.parseInt(interval, 10) || 5;
  const candles1m = generateLocal1mCandles(stock, sessionInfo.sessionDate);
  const candles = aggregateCandles(candles1m, intervalMinutes);

  const first = candles[0];
  const last = candles[candles.length - 1];
  const sessionOpen = first ? first.open : round2(stock.open ?? stock.price);
  const currentPrice = last ? last.close : round2(stock.price);
  const prevClose = round2(stock.previousClose ?? sessionOpen);
  const dayHigh = candles.reduce((m, c) => Math.max(m, c.high), sessionOpen);
  const dayLow = candles.reduce((m, c) => Math.min(m, c.low), sessionOpen);
  const change = round2(currentPrice - prevClose);
  const changePercent = prevClose > 0 ? round2((change / prevClose) * 100) : 0;

  return {
    ok: true,
    symbol: stock.symbol,
    name: stock.name,
    sector: stock.sector,
    interval,
    intervalMinutes,
    timezone: sessionInfo.timezone,
    todayIst: sessionInfo.todayIst,
    sessionDate: sessionInfo.sessionDate,
    sessionWindow: sessionInfo.sessionWindow,
    isTradingDay: sessionInfo.isTradingDay,
    isMarketOpen: sessionInfo.isMarketOpen,
    marketStatus: sessionInfo.isMarketOpen ? 'OPEN' : 'CLOSED',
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
      marketStatus: sessionInfo.isMarketOpen ? 'OPEN' : 'CLOSED',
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

function buildUnavailablePayload(symbol, interval, errorMessage) {
  const stock = STOCKS.find((s) => s.symbol.toUpperCase() === String(symbol).toUpperCase()) || STOCKS[0];
  const now = new Date();
  const nowIso = now.toISOString();
  const currentTimeIst = formatIstDateTime(now);
  const sessionInfo = resolveNseSessionInfo(now);

  return {
    ok: true,
    symbol: stock.symbol,
    name: stock.name,
    sector: stock.sector,
    interval,
    intervalMinutes: Number.parseInt(interval, 10) || 5,
    timezone: sessionInfo.timezone,
    todayIst: sessionInfo.todayIst,
    sessionDate: sessionInfo.todayIst,
    sessionWindow: sessionInfo.sessionWindow,
    isTradingDay: sessionInfo.isTradingDay,
    isMarketOpen: sessionInfo.isMarketOpen,
    marketStatus: sessionInfo.isMarketOpen ? 'OPEN' : 'CLOSED',
    holidayReason: sessionInfo.holidayReason,
    marketStatusLabel: sessionInfo.marketStatusLabel,
    todayDataAvailable: false,
    unavailableMessage: `Today's market data unavailable — ${errorMessage || 'Unable to reach market data API.'}`,
    dataMode: 'UNAVAILABLE',
    dataSourceLabel: 'UNAVAILABLE · Yahoo Finance (NSE / NSI)',
    providerName: 'Yahoo Finance (NSE / NSI)',
    marketDataStatus: {
      dataType: 'UNAVAILABLE',
      providerName: 'Yahoo Finance (NSE / NSI)',
      marketStatus: sessionInfo.isMarketOpen ? 'OPEN' : 'CLOSED',
      marketStatusDetail: sessionInfo.marketStatusLabel,
      currentTimeIst,
      lastUpdatedIso: nowIso,
      lastUpdatedIst: currentTimeIst,
      latestCandleTimestampIso: null,
      latestCandleTimeIst: null,
      latestMarketTimestampIso: null,
      dataDelayMinutes: null,
      dataDelaySeconds: null,
      dataDelayLabel: 'Delay unknown',
      todayDataAvailable: false,
      isSimulated: false,
    },
    prevClose: round2(stock.previousClose ?? stock.price),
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

/**
 * Fetches CURRENT TRADING DAY intraday OHLCV candles from the backend API.
 * - In default `live` mode: NEVER silently replaces missing/failed exchange data with
 *   simulated or previous-day candles; returns an explicit `UNAVAILABLE` payload instead.
 * - In explicit `simulated` mode: returns deterministic simulated candles clearly labeled SIMULATED.
 */
export async function fetchIntradayCandles(symbol, interval = '5m', options = {}) {
  const opts =
    options && typeof options === 'object' && 'aborted' in options
      ? { signal: options }
      : options || {};
  const { mode = 'live', refresh = false, signal } = opts;

  const safeSymbol = String(symbol || 'RELIANCE').trim().toUpperCase();
  const safeInterval = ALLOWED_INTERVALS.includes(interval) ? interval : '5m';
  const safeMode = mode === 'simulated' ? 'simulated' : 'live';
  const qs = `interval=${encodeURIComponent(safeInterval)}&mode=${encodeURIComponent(safeMode)}${
    refresh ? '&refresh=1' : ''
  }`;

  const res = await apiRequest(`/api/market/intraday/${encodeURIComponent(safeSymbol)}?${qs}`, {
    signal,
  });

  if (res.ok && res.data?.ok) {
    return res.data;
  }
  if (res.aborted) {
    return null;
  }

  if (safeMode === 'simulated') {
    return buildLocalIntradayPayload(safeSymbol, safeInterval);
  }

  return buildUnavailablePayload(safeSymbol, safeInterval, res.error);
}

/**
 * Builds local portfolio performance series for Demo Mode or offline fallback.
 */
export function buildLocalPortfolioPerformance(portfolio, timeframe = '1D', interval = '5m') {
  const stockMap = new Map(STOCKS.map((s) => [s.symbol, s]));
  const holdings = Array.isArray(portfolio?.holdings) ? portfolio.holdings : [];
  const cash = typeof portfolio?.cash === 'number' ? round2(portfolio.cash) : 1000000;
  const sessionInfo = resolveNseSessionInfo(new Date());

  if (timeframe === '1D') {
    const intervalMinutes = Number.parseInt(interval, 10) || 5;
    const refStock = STOCKS[0];
    const baseSeries = aggregateCandles(
      generateLocal1mCandles(refStock, sessionInfo.sessionDate),
      intervalMinutes
    );

    const candleBySymbol = new Map();
    for (const h of holdings) {
      const st = stockMap.get(h.symbol);
      if (st) {
        candleBySymbol.set(
          h.symbol,
          aggregateCandles(generateLocal1mCandles(st, sessionInfo.sessionDate), intervalMinutes)
        );
      }
    }

    const rawPoints = baseSeries.map((refCandle, idx) => {
      let holdingsVal = 0;
      for (const h of holdings) {
        const series = candleBySymbol.get(h.symbol);
        const px = series?.[idx]?.close ?? stockMap.get(h.symbol)?.price ?? h.avgPrice;
        holdingsVal += h.qty * px;
      }
      return {
        timestamp: refCandle.timestamp,
        timeIst: refCandle.timeIst,
        label: refCandle.timeIst,
        cash,
        holdingsValue: round2(holdingsVal),
        portfolioValue: round2(cash + holdingsVal),
      };
    });

    const baselineValue = rawPoints.length > 0 ? rawPoints[0].portfolioValue : cash;
    const points = rawPoints.map((pt, idx) => {
      const prevVal = idx > 0 ? rawPoints[idx - 1].portfolioValue : baselineValue;
      const stepReturn = round2(pt.portfolioValue - prevVal);
      const stepReturnPercent = prevVal > 0 ? round2((stepReturn / prevVal) * 100) : 0;
      const dayPnl = round2(pt.portfolioValue - baselineValue);
      const dayPnlPercent = baselineValue > 0 ? round2((dayPnl / baselineValue) * 100) : 0;
      return { ...pt, stepReturn, stepReturnPercent, dayPnl, dayPnlPercent };
    });

    const currentValue = points.length > 0 ? points[points.length - 1].portfolioValue : cash;
    const periodReturn = round2(currentValue - baselineValue);
    const periodReturnPercent =
      baselineValue > 0 ? round2((periodReturn / baselineValue) * 100) : 0;

    return {
      ok: true,
      timeframe,
      interval,
      timezone: sessionInfo.timezone,
      sessionDate: sessionInfo.sessionDate,
      sessionWindow: sessionInfo.sessionWindow,
      isTradingDay: sessionInfo.isTradingDay,
      isMarketOpen: sessionInfo.isMarketOpen,
      holidayReason: sessionInfo.holidayReason,
      dataMode: 'SIMULATED',
      dataSourceLabel: 'SIMULATED · Intraday Session Valuation',
      baselineValue,
      currentValue,
      periodReturn,
      periodReturnPercent,
      points,
    };
  }

  const timeframeDaysMap = {
    '1W': 7,
    '1M': 22,
    '3M': 66,
    '1Y': 252,
    ALL: 9999,
  };
  const limitDays = timeframeDaysMap[timeframe] || 22;

  const dateSet = new Set();
  for (const st of STOCKS) {
    if (Array.isArray(st.history)) {
      for (const bar of st.history) {
        if (bar?.isoDate) dateSet.add(bar.isoDate);
      }
    }
  }
  const selectedDates = Array.from(dateSet).sort().slice(-limitDays);

  const historyBySymbol = new Map();
  for (const h of holdings) {
    const st = stockMap.get(h.symbol);
    const map = new Map();
    if (st && Array.isArray(st.history)) {
      for (const bar of st.history) {
        if (bar?.isoDate && typeof bar.close === 'number') {
          map.set(bar.isoDate, bar.close);
        }
      }
    }
    historyBySymbol.set(h.symbol, map);
  }

  const lastKnown = new Map();
  const points = [];

  for (let i = 0; i < selectedDates.length; i += 1) {
    const dateStr = selectedDates[i];
    let holdingsVal = 0;
    for (const h of holdings) {
      const closePx = historyBySymbol.get(h.symbol)?.get(dateStr);
      if (typeof closePx === 'number') lastKnown.set(h.symbol, closePx);
      const markPx = lastKnown.get(h.symbol) ?? stockMap.get(h.symbol)?.price ?? h.avgPrice;
      holdingsVal += h.qty * markPx;
    }

    const portfolioValue = round2(cash + holdingsVal);
    const prevValue = i > 0 ? points[i - 1].portfolioValue : portfolioValue;
    const dailyReturn = round2(portfolioValue - prevValue);
    const dailyReturnPercent = prevValue > 0 ? round2((dailyReturn / prevValue) * 100) : 0;

    const dObj = new Date(`${dateStr}T00:00:00Z`);
    const label = Number.isNaN(dObj.getTime())
      ? dateStr
      : dObj.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          timeZone: 'UTC',
        });

    points.push({
      date: dateStr,
      label,
      cash,
      holdingsValue: round2(holdingsVal),
      portfolioValue,
      dailyReturn,
      dailyReturnPercent,
    });
  }

  const baselineValue = points.length > 0 ? points[0].portfolioValue : cash;
  const currentValue = points.length > 0 ? points[points.length - 1].portfolioValue : cash;
  const enrichedPoints = points.map((pt) => {
    const cumulativeReturn = round2(pt.portfolioValue - baselineValue);
    const cumulativeReturnPercent =
      baselineValue > 0 ? round2((cumulativeReturn / baselineValue) * 100) : 0;
    return { ...pt, cumulativeReturn, cumulativeReturnPercent };
  });

  const periodReturn = round2(currentValue - baselineValue);
  const periodReturnPercent =
    baselineValue > 0 ? round2((periodReturn / baselineValue) * 100) : 0;

  return {
    ok: true,
    timeframe,
    interval: '1d',
    timezone: sessionInfo.timezone,
    sessionDate: sessionInfo.sessionDate,
    sessionWindow: sessionInfo.sessionWindow,
    isTradingDay: sessionInfo.isTradingDay,
    isMarketOpen: sessionInfo.isMarketOpen,
    holidayReason: sessionInfo.holidayReason,
    dataMode: 'HISTORICAL',
    dataSourceLabel: 'HISTORICAL · NSE Daily Closes (Yahoo Finance Snapshot)',
    baselineValue,
    currentValue,
    periodReturn,
    periodReturnPercent,
    points: enrichedPoints,
  };
}

/**
 * Fetches portfolio performance from backend when authenticated, or computes locally in Demo Mode.
 */
export async function fetchPortfolioPerformance(
  portfolio,
  timeframe = '1D',
  interval = '5m',
  isAuthenticated = false,
  signal
) {
  const safeTf = ALLOWED_TIMEFRAMES.includes(timeframe) ? timeframe : '1D';
  const safeInt = ALLOWED_INTERVALS.includes(interval) ? interval : '5m';

  if (isAuthenticated) {
    const res = await apiRequest(
      `/api/portfolio/performance?timeframe=${encodeURIComponent(safeTf)}&interval=${encodeURIComponent(safeInt)}`,
      { signal }
    );
    if (res.ok && res.data?.ok && Array.isArray(res.data.points)) {
      return res.data;
    }
    if (res.aborted) return null;
  }

  return buildLocalPortfolioPerformance(portfolio, safeTf, safeInt);
}
