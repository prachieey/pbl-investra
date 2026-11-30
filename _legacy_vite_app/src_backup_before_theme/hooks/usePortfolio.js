import { useState, useEffect, useCallback } from 'react';
import {
  getPortfolio,
  subscribePortfolio,
  computePortfolioMetrics,
  resetPortfolio as resetStorePortfolio,
  buyStock as executeBuyStock,
  sellStock as executeSellStock,
} from '../lib/portfolioStore.js';

/**
 * Custom React hook to consume and react to portfolio state changes
 */
export function usePortfolio() {
  const [portfolio, setPortfolio] = useState(() => getPortfolio());
  const [metrics, setMetrics] = useState(() => computePortfolioMetrics(portfolio));

  useEffect(() => {
    // Subscribe to store updates
    const unsubscribe = subscribePortfolio((newPortfolio) => {
      setPortfolio(newPortfolio);
      setMetrics(computePortfolioMetrics(newPortfolio));
    });

    return unsubscribe;
  }, []);

  const resetPortfolio = useCallback(() => {
    const fresh = resetStorePortfolio();
    setPortfolio(fresh);
    setMetrics(computePortfolioMetrics(fresh));
    return fresh;
  }, []);

  const buy = useCallback((symbol, qty) => {
    return executeBuyStock(symbol, qty);
  }, []);

  const sell = useCallback((symbol, qty) => {
    return executeSellStock(symbol, qty);
  }, []);

  return {
    portfolio,
    metrics,
    resetPortfolio,
    buy,
    sell,
  };
}

export default usePortfolio;
