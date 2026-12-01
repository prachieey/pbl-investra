import { useState, useEffect, useCallback } from 'react';
import {
  getWatchlist,
  subscribeWatchlist,
  toggleWatchlistSymbol,
} from '../stores/watchlistStore.js';

/**
 * Hook to read and toggle watchlist symbols reactively across components
 */
export function useWatchlist() {
  const [watchlist, setWatchlist] = useState(() => getWatchlist());

  useEffect(() => {
    const unsubscribe = subscribeWatchlist((updated) => {
      setWatchlist(updated);
    });
    return unsubscribe;
  }, []);

  const toggle = useCallback((symbol) => {
    return toggleWatchlistSymbol(symbol);
  }, []);

  const isStarred = useCallback(
    (symbol) => {
      if (!symbol) return false;
      return watchlist.includes(symbol.toUpperCase());
    },
    [watchlist]
  );

  return {
    watchlist,
    toggle,
    isStarred,
  };
}

export default useWatchlist;
