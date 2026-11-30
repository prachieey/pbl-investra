const WATCHLIST_STORAGE_KEY = 'investra_watchlist_v1';

// Initial sample watchlist for engaging demo
const DEFAULT_WATCHLIST = ['RELIANCE', 'TCS', 'HDFCBANK'];

const listeners = new Set();

function notify() {
  const current = getWatchlist();
  listeners.forEach((listener) => {
    try {
      listener(current);
    } catch (err) {
      console.error('Error in watchlist subscriber:', err);
    }
  });
}

/**
 * Retrieves watchlist array of symbols from localStorage safely
 * @returns {string[]}
 */
export function getWatchlist() {
  if (typeof window === 'undefined') return DEFAULT_WATCHLIST;

  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(DEFAULT_WATCHLIST));
      return DEFAULT_WATCHLIST;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(DEFAULT_WATCHLIST));
      return DEFAULT_WATCHLIST;
    }
    return parsed.filter((item) => typeof item === 'string');
  } catch (err) {
    console.warn('Failed to parse watchlist from localStorage, resetting:', err);
    try {
      localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(DEFAULT_WATCHLIST));
    } catch {
      // ignore
    }
    return DEFAULT_WATCHLIST;
  }
}

/**
 * Saves watchlist array to localStorage
 * @param {string[]} symbols
 */
export function saveWatchlist(symbols) {
  if (typeof window === 'undefined') return;
  try {
    const unique = Array.from(new Set(symbols.map((s) => s.toUpperCase())));
    localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(unique));
    notify();
  } catch (err) {
    console.error('Failed to save watchlist:', err);
  }
}

/**
 * Toggles a symbol in the watchlist
 * @param {string} symbol
 * @returns {boolean} whether the symbol is now in the watchlist
 */
export function toggleWatchlistSymbol(symbol) {
  if (!symbol) return false;
  const current = getWatchlist();
  const upper = symbol.toUpperCase();
  const exists = current.includes(upper);

  let updated;
  if (exists) {
    updated = current.filter((s) => s !== upper);
  } else {
    updated = [...current, upper];
  }

  saveWatchlist(updated);
  return !exists;
}

/**
 * Checks if a symbol is starred
 * @param {string} symbol
 * @returns {boolean}
 */
export function isSymbolStarred(symbol) {
  if (!symbol) return false;
  const list = getWatchlist();
  return list.includes(symbol.toUpperCase());
}

/**
 * Subscribes to watchlist changes
 * @param {Function} listener
 * @returns {Function} unsubscribe
 */
export function subscribeWatchlist(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
