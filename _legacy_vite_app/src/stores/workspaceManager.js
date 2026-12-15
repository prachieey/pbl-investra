/**
 * INVESTRA AI — Isolated Workspace Manager
 *
 * Strictly separates:
 * 1. Authenticated User Workspace (persisted per-user in MongoDB via /api/workspace/*)
 * 2. Demo Mode Sandbox Workspace (isolated under "investra_demo_workspace_v2" in localStorage)
 * 3. Guest / Logged-out State (empty in-memory state; private routes redirect to /login)
 *
 * Purges legacy un-namespaced localStorage keys so demo data and real user data can never mix.
 */

import { STOCKS } from '../data/stocks.js';
import { apiRequest } from '../services/apiClient.js';

export const INITIAL_CASH = 1000000;

export const DEMO_ACTIVE_KEY = 'investra_demo_mode_active_v2';
export const DEMO_WORKSPACE_KEY = 'investra_demo_workspace_v2';

const LEGACY_MIXED_KEYS = [
  'investra_profile_v1',
  'investra_portfolio_v1',
  'investra_portfolio_v2',
  'investra_watchlist_v1',
  'investra_compare_v1',
  'investra_profiles_v1',
  'investra_calls_v1',
  'investra_users_v1',
  'investra_session_v1',
  'investra_welcome_emails_v1',
];

export const DEMO_ACCOUNT_USER = Object.freeze({
  id: 'demo_account',
  name: 'Demo Account',
  email: 'demo@investra.sandbox',
  experienceLevel: 'Learner',
  isDemo: true,
  createdAt: '2026-01-01T00:00:00.000Z',
});

function hasLocalStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function purgeLegacyMixedStorage() {
  if (!hasLocalStorage()) return;
  for (const key of LEGACY_MIXED_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
}

export function createCleanUserWorkspace() {
  return {
    portfolio: {
      cash: INITIAL_CASH,
      holdings: [],
      transactions: [],
      orders: [],
      snapshots: [
        {
          timestamp: new Date().toISOString(),
          totalValue: INITIAL_CASH,
        },
      ],
    },
    watchlist: [],
    compareSymbols: [],
    tradeJournal: [],
    finfluencerProfiles: [],
    finfluencerCalls: [],
  };
}

/**
 * Creates a clearly identifiable sample workspace exclusively for Demo Mode.
 * Pre-populated with sample virtual trades & watchlist so visitors exploring Demo Mode
 * immediately see rich charts and ledger activity without touching any real account.
 */
export function createSampleDemoWorkspace() {
  const tcs = STOCKS.find((s) => s.symbol === 'TCS');
  const reliance = STOCKS.find((s) => s.symbol === 'RELIANCE');

  const holdings = [];
  const transactions = [];
  let cash = INITIAL_CASH;
  const nowIso = new Date().toISOString();

  if (tcs && typeof tcs.price === 'number') {
    const qty = 20;
    const entryPrice = Math.round(tcs.price * 0.975 * 100) / 100;
    const cost = Math.round(qty * entryPrice * 100) / 100;
    cash = Math.round((cash - cost) * 100) / 100;
    holdings.push({ symbol: 'TCS', qty, avgPrice: entryPrice });
    transactions.push({
      id: 'demo_tx_tcs_seed',
      timestamp: nowIso,
      type: 'BUY',
      symbol: 'TCS',
      name: tcs.name,
      qty,
      price: entryPrice,
      total: cost,
    });
  }

  if (reliance && typeof reliance.price === 'number') {
    const qty = 35;
    const entryPrice = Math.round(reliance.price * 0.982 * 100) / 100;
    const cost = Math.round(qty * entryPrice * 100) / 100;
    cash = Math.round((cash - cost) * 100) / 100;
    holdings.push({ symbol: 'RELIANCE', qty, avgPrice: entryPrice });
    transactions.unshift({
      id: 'demo_tx_rel_seed',
      timestamp: nowIso,
      type: 'BUY',
      symbol: 'RELIANCE',
      name: reliance.name,
      qty,
      price: entryPrice,
      total: cost,
    });
  }

  const stockMap = new Map(STOCKS.map((s) => [s.symbol, s]));
  const currentHoldingsVal = holdings.reduce((sum, h) => {
    const st = stockMap.get(h.symbol);
    return sum + h.qty * (st ? st.price : h.avgPrice);
  }, 0);

  return {
    portfolio: {
      cash,
      holdings,
      transactions,
      orders: transactions.map((tx, idx) => ({
        orderId: `ORD-DEMO-${String(idx + 1).padStart(4, '0')}`,
        side: tx.type,
        orderType: 'MARKET',
        symbol: tx.symbol,
        name: tx.name,
        qty: tx.qty,
        limitPrice: null,
        executionPrice: tx.price,
        orderPrice: tx.price,
        totalAmount: tx.total,
        charges: 0,
        status: 'FILLED',
        statusReason: 'Demo sample seed position',
        realizedPnl: null,
        priceSource: 'Demo Sandbox',
        dataType: 'SIMULATED',
        createdAt: tx.timestamp,
        executedAt: tx.timestamp,
      })),
      snapshots: [
        { timestamp: nowIso, totalValue: INITIAL_CASH },
        {
          timestamp: nowIso,
          totalValue: Math.round((cash + currentHoldingsVal) * 100) / 100,
        },
      ],
    },
    watchlist: ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY'],
    compareSymbols: ['TCS', 'INFY'],
    tradeJournal: [
      {
        id: 'demo_journal_seed_1',
        timestamp: nowIso,
        symbol: 'TCS',
        sentiment: 'Bullish',
        notes:
          '[Demo Sample Note] Watching IT large-cap deal wins and operating margin resilience near 52-week support.',
      },
    ],
    finfluencerProfiles: [],
    finfluencerCalls: [],
  };
}

function normalizeWorkspace(raw) {
  const fallback = createCleanUserWorkspace();
  if (!raw || typeof raw !== 'object') return fallback;

  const rawPortfolio = raw.portfolio && typeof raw.portfolio === 'object' ? raw.portfolio : {};
  const cash =
    typeof rawPortfolio.cash === 'number' && Number.isFinite(rawPortfolio.cash) && rawPortfolio.cash >= 0
      ? Math.round(rawPortfolio.cash * 100) / 100
      : INITIAL_CASH;

  const holdings = Array.isArray(rawPortfolio.holdings) ? rawPortfolio.holdings : [];
  const transactions = Array.isArray(rawPortfolio.transactions) ? rawPortfolio.transactions : [];
  const snapshots =
    Array.isArray(rawPortfolio.snapshots) && rawPortfolio.snapshots.length > 0
      ? rawPortfolio.snapshots.slice(-60)
      : [{ timestamp: new Date().toISOString(), totalValue: cash }];

  return {
    portfolio: {
      cash,
      holdings,
      transactions,
      snapshots,
    },
    watchlist: Array.isArray(raw.watchlist)
      ? raw.watchlist.filter((s) => typeof s === 'string')
      : [],
    compareSymbols: Array.isArray(raw.compareSymbols)
      ? raw.compareSymbols.filter((s) => typeof s === 'string').slice(0, 3)
      : [],
    tradeJournal: Array.isArray(raw.tradeJournal)
      ? raw.tradeJournal.filter((j) => j && typeof j.notes === 'string')
      : [],
    finfluencerProfiles: Array.isArray(raw.finfluencerProfiles) ? raw.finfluencerProfiles : [],
    finfluencerCalls: Array.isArray(raw.finfluencerCalls) ? raw.finfluencerCalls : [],
  };
}

// Active singleton session state
let currentMode = 'guest'; // 'guest' | 'demo' | 'authenticated'
let currentUserId = null;
let activeWorkspace = createCleanUserWorkspace();
const workspaceListeners = new Set();

function notifyWorkspaceListeners() {
  workspaceListeners.forEach((fn) => {
    try {
      fn(activeWorkspace, currentMode);
    } catch (err) {
      console.error('[WorkspaceManager] Listener error:', err);
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('investra_workspace_changed', { detail: { mode: currentMode } }));
    window.dispatchEvent(
      new CustomEvent('investra_profiles_updated', {
        detail: { count: activeWorkspace.finfluencerProfiles.length },
      })
    );
    window.dispatchEvent(
      new CustomEvent('investra_calls_updated', {
        detail: { count: activeWorkspace.finfluencerCalls.length },
      })
    );
  }
}

export function subscribeWorkspace(listener) {
  workspaceListeners.add(listener);
  return () => {
    workspaceListeners.delete(listener);
  };
}

export function getWorkspaceMode() {
  return currentMode;
}

export function isDemoModePersisted() {
  if (!hasLocalStorage()) return false;
  try {
    return window.localStorage.getItem(DEMO_ACTIVE_KEY) === 'true';
  } catch {
    return false;
  }
}

function loadDemoWorkspaceFromStorage() {
  if (!hasLocalStorage()) return createSampleDemoWorkspace();
  try {
    const raw = window.localStorage.getItem(DEMO_WORKSPACE_KEY);
    if (!raw) {
      const seeded = createSampleDemoWorkspace();
      window.localStorage.setItem(DEMO_WORKSPACE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    return normalizeWorkspace(parsed);
  } catch {
    const seeded = createSampleDemoWorkspace();
    try {
      window.localStorage.setItem(DEMO_WORKSPACE_KEY, JSON.stringify(seeded));
    } catch {
      // ignore
    }
    return seeded;
  }
}

function persistDemoWorkspaceToStorage() {
  if (!hasLocalStorage() || currentMode !== 'demo') return;
  try {
    window.localStorage.setItem(DEMO_WORKSPACE_KEY, JSON.stringify(activeWorkspace));
  } catch (err) {
    console.warn('[WorkspaceManager] Could not save demo workspace:', err);
  }
}

/**
 * Activates a real authenticated user's MongoDB workspace and disables Demo Mode.
 */
export function activateAuthenticatedWorkspace(userId, serverWorkspace) {
  purgeLegacyMixedStorage();
  if (hasLocalStorage()) {
    try {
      window.localStorage.removeItem(DEMO_ACTIVE_KEY);
    } catch {
      // ignore
    }
  }
  currentMode = 'authenticated';
  currentUserId = String(userId);
  activeWorkspace = normalizeWorkspace(serverWorkspace);
  notifyWorkspaceListeners();
}

/**
 * Activates isolated Demo Mode workspace.
 */
export function activateDemoWorkspace() {
  purgeLegacyMixedStorage();
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(DEMO_ACTIVE_KEY, 'true');
    } catch {
      // ignore
    }
  }
  currentMode = 'demo';
  currentUserId = DEMO_ACCOUNT_USER.id;
  activeWorkspace = loadDemoWorkspaceFromStorage();
  notifyWorkspaceListeners();
}

/**
 * Resets Demo Mode back to fresh pre-seeded sample state (only affects Demo Mode).
 */
export function resetAllDemoData() {
  if (currentMode !== 'demo') return null;
  const freshDemo = createSampleDemoWorkspace();
  activeWorkspace = freshDemo;
  persistDemoWorkspaceToStorage();
  notifyWorkspaceListeners();
  return freshDemo;
}

/**
 * Clears active workspace upon logout or exiting Demo Mode.
 */
export function deactivateWorkspace() {
  if (hasLocalStorage()) {
    try {
      window.localStorage.removeItem(DEMO_ACTIVE_KEY);
    } catch {
      // ignore
    }
  }
  currentMode = 'guest';
  currentUserId = null;
  activeWorkspace = createCleanUserWorkspace();
  notifyWorkspaceListeners();
}

// ============================================================================
// Domain Slice Accessors & Mutators (sync in-memory + MongoDB / Demo persistence)
// ============================================================================

export function getActivePortfolio() {
  return activeWorkspace.portfolio;
}

export function replaceActivePortfolioFromServer(portfolio) {
  if (currentMode !== 'authenticated' || !portfolio) return;
  activeWorkspace = {
    ...activeWorkspace,
    portfolio,
  };
  notifyWorkspaceListeners();
}

export function setActivePortfolio(portfolio) {
  if (currentMode === 'guest') return;
  activeWorkspace = {
    ...activeWorkspace,
    portfolio,
  };
  if (currentMode === 'demo') {
    persistDemoWorkspaceToStorage();
  } else if (currentMode === 'authenticated' && currentUserId) {
    const expectedUser = currentUserId;
    void apiRequest('/api/workspace/portfolio', {
      method: 'PUT',
      body: { portfolio },
    }).then((res) => {
      if (!res.ok && currentUserId === expectedUser) {
        console.warn('[WorkspaceManager] Failed to sync portfolio to MongoDB:', res.error);
      }
    });
  }
  notifyWorkspaceListeners();
}

export function getActiveWatchlist() {
  return activeWorkspace.watchlist;
}

export function replaceActiveWatchlistFromServer(watchlist) {
  if (currentMode !== 'authenticated' || !Array.isArray(watchlist)) return;
  activeWorkspace = {
    ...activeWorkspace,
    watchlist,
  };
  notifyWorkspaceListeners();
}

export function setActiveWatchlist(watchlist) {
  if (currentMode === 'guest') return;
  const unique = Array.from(new Set(watchlist.map((s) => String(s).trim().toUpperCase()).filter(Boolean)));
  activeWorkspace = {
    ...activeWorkspace,
    watchlist: unique,
  };
  if (currentMode === 'demo') {
    persistDemoWorkspaceToStorage();
  } else if (currentMode === 'authenticated' && currentUserId) {
    void apiRequest('/api/workspace/watchlist', {
      method: 'PUT',
      body: { watchlist: unique },
    });
  }
  notifyWorkspaceListeners();
}

export function getActiveCompareSymbols() {
  return activeWorkspace.compareSymbols;
}

export function setActiveCompareSymbols(symbols) {
  if (currentMode === 'guest') return;
  const sanitized = Array.from(
    new Set(
      (Array.isArray(symbols) ? symbols : [])
        .map((s) => String(s).trim().toUpperCase())
        .filter((s) => STOCKS.some((st) => st.symbol === s))
    )
  ).slice(0, 3);

  activeWorkspace = {
    ...activeWorkspace,
    compareSymbols: sanitized,
  };
  if (currentMode === 'demo') {
    persistDemoWorkspaceToStorage();
  } else if (currentMode === 'authenticated' && currentUserId) {
    void apiRequest('/api/workspace/compare', {
      method: 'PUT',
      body: { compareSymbols: sanitized },
    });
  }
  notifyWorkspaceListeners();
}

export function getActiveFinfluencerProfiles() {
  return activeWorkspace.finfluencerProfiles;
}

export function setActiveFinfluencerProfiles(profiles) {
  if (currentMode === 'guest') return false;
  const nextProfiles = Array.isArray(profiles) ? profiles : [];
  activeWorkspace = {
    ...activeWorkspace,
    finfluencerProfiles: nextProfiles,
  };
  if (currentMode === 'demo') {
    persistDemoWorkspaceToStorage();
  } else if (currentMode === 'authenticated' && currentUserId) {
    void apiRequest('/api/workspace/finfluencers', {
      method: 'PUT',
      body: { finfluencerProfiles: nextProfiles },
    });
  }
  notifyWorkspaceListeners();
  return true;
}

export function getActiveFinfluencerCalls() {
  return activeWorkspace.finfluencerCalls;
}

export function setActiveFinfluencerCalls(calls) {
  if (currentMode === 'guest') return false;
  const nextCalls = Array.isArray(calls) ? calls : [];
  activeWorkspace = {
    ...activeWorkspace,
    finfluencerCalls: nextCalls,
  };
  if (currentMode === 'demo') {
    persistDemoWorkspaceToStorage();
  } else if (currentMode === 'authenticated' && currentUserId) {
    void apiRequest('/api/workspace/finfluencers', {
      method: 'PUT',
      body: { finfluencerCalls: nextCalls },
    });
  }
  notifyWorkspaceListeners();
  return true;
}

export function getActiveTradeJournal() {
  return activeWorkspace.tradeJournal;
}

export function replaceActiveTradeJournalFromServer(entries) {
  if (currentMode !== 'authenticated' || !Array.isArray(entries)) return;
  activeWorkspace = {
    ...activeWorkspace,
    tradeJournal: entries,
  };
  notifyWorkspaceListeners();
}

export function setActiveTradeJournal(entries) {
  if (currentMode === 'guest') return false;
  const nextEntries = Array.isArray(entries) ? entries : [];
  activeWorkspace = {
    ...activeWorkspace,
    tradeJournal: nextEntries,
  };
  if (currentMode === 'demo') {
    persistDemoWorkspaceToStorage();
  } else if (currentMode === 'authenticated' && currentUserId) {
    void apiRequest('/api/workspace/journal', {
      method: 'PUT',
      body: { tradeJournal: nextEntries },
    });
  }
  notifyWorkspaceListeners();
  return true;
}
