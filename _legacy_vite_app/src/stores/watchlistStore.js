/**
 * INVESTRA AI — Personal Watchlist Store
 * Handles watchlist state mutations and syncing across Demo Mode and authenticated workspaces.
 */

import { apiRequest } from '../services/apiClient.js';
import {
  getActiveWatchlist,
  getWorkspaceMode,
  replaceActiveWatchlistFromServer,
  setActiveWatchlist,
  subscribeWorkspace,
} from './workspaceManager.js';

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

subscribeWorkspace(() => {
  notify();
});

/**
 * Retrieves watchlist array of symbols from active isolated workspace
 * @returns {string[]}
 */
export function getWatchlist() {
  const list = getActiveWatchlist();
  if (!Array.isArray(list)) return [];
  return list.filter((item) => typeof item === 'string');
}

/**
 * Saves watchlist array to active isolated workspace
 * @param {string[]} symbols
 */
export function saveWatchlist(symbols) {
  const unique = Array.from(new Set((Array.isArray(symbols) ? symbols : []).map((s) => s.toUpperCase())));
  setActiveWatchlist(unique);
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

  if (getWorkspaceMode() === 'authenticated') {
    const optimistic = exists ? current.filter((s) => s !== upper) : [...current, upper];
    replaceActiveWatchlistFromServer(optimistic);

    const req = exists
      ? apiRequest(`/api/watchlist/${encodeURIComponent(upper)}`, { method: 'DELETE' })
      : apiRequest('/api/watchlist', { method: 'POST', body: { symbol: upper } });

    void req.then((res) => {
      if (res.ok && Array.isArray(res.data?.watchlist)) {
        replaceActiveWatchlistFromServer(res.data.watchlist);
      } else if (!res.ok) {
        // Revert optimistic update on server failure
        replaceActiveWatchlistFromServer(current);
      }
    });
    return !exists;
  }

  const updated = exists ? current.filter((s) => s !== upper) : [...current, upper];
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
  return getWatchlist().includes(symbol.toUpperCase());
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
