/**
 * INVESTRA AI — Live Market Store
 * Manages live market quote refreshes overlaid on top of the offline NSE market snapshot.
 */

import { STOCKS, formatMarketCapLabel, marketDataMeta } from '../data/stocks.js';
import { INDICES } from '../data/indices.js';

const listeners = new Set();

let state = {
  version: 0,
  isLive: false,
  isRefreshing: false,
  lastUpdatedAt: marketDataMeta?.fetchedAt || null,
  marketState: STOCKS?.[0]?.marketState || 'CLOSED',
  source: marketDataMeta?.source || 'Yahoo Finance (delayed snapshot)',
  error: null,
};

let activeFetchPromise = null;
let pollTimer = null;
let visibilityListenerAttached = false;
let lastSuccessMs = 0;

function emit() {
  for (const listener of listeners) {
    try {
      listener(state);
    } catch {
      // ignore subscriber errors
    }
  }
}

function getTodayIstIso(isoTimestamp) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(isoTimestamp ? new Date(isoTimestamp) : new Date());
}

function applyLiveQuotes(payload) {
  if (!payload || typeof payload !== 'object') return false;

  const stocksMap = payload.stocks || {};
  const indicesMap = payload.indices || {};
  const fetchedAt = payload.fetchedAt || new Date().toISOString();
  const todayIso = getTodayIstIso(fetchedAt);

  let updatedAny = false;
  let detectedMarketState = null;

  for (const stock of STOCKS) {
    const live = stocksMap[stock.symbol];
    if (!live || typeof live.price !== 'number' || !Number.isFinite(live.price)) continue;

    stock.price = live.price;
    if (typeof live.open === 'number' && Number.isFinite(live.open)) {
      stock.open = live.open;
    }
    if (typeof live.prevClose === 'number' && Number.isFinite(live.prevClose)) {
      stock.previousClose = live.prevClose;
    }
    if (typeof live.change === 'number' && Number.isFinite(live.change)) {
      stock.change = live.change;
    }
    if (typeof live.changePercent === 'number' && Number.isFinite(live.changePercent)) {
      stock.changePercent = live.changePercent;
    }
    stock.isPositive = stock.change >= 0;
    if (typeof live.dayHigh === 'number') stock.dayHigh = live.dayHigh;
    if (typeof live.dayLow === 'number') stock.dayLow = live.dayLow;
    if (typeof live.marketCap === 'number') {
      stock.marketCap = live.marketCap;
      stock.marketCapLabel = formatMarketCapLabel(live.marketCap);
    }
    if (typeof live.pe === 'number') stock.pe = live.pe;
    if (typeof live.high52 === 'number') stock.high52 = live.high52;
    if (typeof live.low52 === 'number') stock.low52 = live.low52;
    if (live.lastTradeTime) stock.lastTradeTime = live.lastTradeTime;
    if (live.marketState) {
      stock.marketState = live.marketState;
      if (!detectedMarketState) detectedMarketState = live.marketState;
    }
    stock.isFallback = false;
    stock.dataSource = 'live';
    stock.lastFetchedAt = fetchedAt;

    // Keep latest history & sparkline point aligned with live price
    if (Array.isArray(stock.history) && stock.history.length > 0) {
      const lastPoint = stock.history[stock.history.length - 1];
      if (lastPoint.isoDate === todayIso) {
        lastPoint.close = live.price;
        lastPoint.price = live.price;
        if (typeof live.dayHigh === 'number') lastPoint.high = Math.max(lastPoint.high ?? live.price, live.dayHigh);
        if (typeof live.dayLow === 'number') lastPoint.low = Math.min(lastPoint.low ?? live.price, live.dayLow);
      }
    }
    if (Array.isArray(stock.sparkline) && stock.sparkline.length > 0) {
      stock.sparkline[stock.sparkline.length - 1] = live.price;
    }

    updatedAny = true;
  }

  for (const idx of INDICES) {
    const live = indicesMap[idx.id];
    if (!live || typeof live.value !== 'number' || !Number.isFinite(live.value)) continue;

    idx.value = live.value;
    if (typeof live.change === 'number' && Number.isFinite(live.change)) {
      idx.change = live.change;
    }
    if (typeof live.changePercent === 'number' && Number.isFinite(live.changePercent)) {
      idx.changePercent = live.changePercent;
    }
    if (live.lastTradeTime) idx.lastTradeTime = live.lastTradeTime;
    if (live.marketState) idx.marketState = live.marketState;
    idx.isFallback = false;
    idx.dataSource = 'live';
    idx.lastFetchedAt = fetchedAt;

    if (Array.isArray(idx.sparkline) && idx.sparkline.length > 0) {
      idx.sparkline[idx.sparkline.length - 1] = live.value;
    }

    updatedAny = true;
  }

  if (updatedAny && marketDataMeta && typeof marketDataMeta === 'object') {
    marketDataMeta.fetchedAt = fetchedAt;
  }

  if (updatedAny) {
    lastSuccessMs = Date.now();
    state = {
      version: state.version + 1,
      isLive: true,
      isRefreshing: false,
      lastUpdatedAt: fetchedAt,
      marketState: detectedMarketState || state.marketState,
      source: payload.source || 'Yahoo Finance (auto-refreshing)',
      error: null,
    };
    emit();
  }

  return updatedAny;
}

export function getMarketDataState() {
  return state;
}

export function subscribeMarketData(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function refreshMarketData({ force = false } = {}) {
  if (activeFetchPromise) return activeFetchPromise;

  state = { ...state, isRefreshing: true, error: null };
  emit();

  activeFetchPromise = (async () => {
    try {
      const url = force ? '/api/market-quotes?force=1' : '/api/market-quotes';
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('Live quote API unavailable in static mode');
      }

      const payload = await response.json();
      const applied = applyLiveQuotes(payload);
      if (!applied) {
        state = { ...state, isRefreshing: false };
        emit();
      }
      return applied;
    } catch (err) {
      // Gracefully keep existing snapshot / last live prices without disrupting UI
      state = {
        ...state,
        isRefreshing: false,
        error: err?.message || 'Unable to refresh quotes',
      };
      emit();
      return false;
    } finally {
      activeFetchPromise = null;
    }
  })();

  return activeFetchPromise;
}

export function startLiveMarketPolling(intervalMs = 30_000) {
  // Fetch immediately on startup
  refreshMarketData({ force: false });

  if (!pollTimer) {
    pollTimer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        refreshMarketData({ force: false });
      }
    }, intervalMs);
  }

  if (!visibilityListenerAttached && typeof document !== 'undefined') {
    visibilityListenerAttached = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSuccessMs > intervalMs) {
        refreshMarketData({ force: false });
      }
    });
  }

  return () => {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };
}
