import { useState, useEffect, useCallback } from 'react';
import {
  getPortfolio,
  subscribePortfolio,
  computePortfolioMetrics,
  resetPortfolioAsync,
  buyStockAsync,
  sellStockAsync,
  cancelOrderAsync,
} from '../stores/portfolioStore.js';
import { subscribeMarketData } from '../stores/liveMarketStore.js';

/**
 * Custom React hook to consume and react to portfolio state changes
 */
export function usePortfolio() {
  const [portfolio, setPortfolio] = useState(() => getPortfolio());
  const [metrics, setMetrics] = useState(() => computePortfolioMetrics(portfolio));
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // Subscribe to store updates
    const unsubscribePortfolio = subscribePortfolio((newPortfolio) => {
      setPortfolio(newPortfolio);
      setMetrics(computePortfolioMetrics(newPortfolio));
    });

    // Recompute valuation & P&L whenever live market prices refresh
    const unsubscribeMarket = subscribeMarketData(() => {
      const latest = getPortfolio();
      setMetrics(computePortfolioMetrics(latest));
    });

    return () => {
      unsubscribePortfolio();
      unsubscribeMarket();
    };
  }, []);

  const resetPortfolio = useCallback(async () => {
    setIsSubmitting(true);
    try {
      const res = await resetPortfolioAsync();
      if (res.ok && res.portfolio) {
        setPortfolio(res.portfolio);
        setMetrics(computePortfolioMetrics(res.portfolio));
      }
      return res;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const buy = useCallback(async (symbol, qty, options) => {
    setIsSubmitting(true);
    try {
      return await buyStockAsync(symbol, qty, options);
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const sell = useCallback(async (symbol, qty, options) => {
    setIsSubmitting(true);
    try {
      return await sellStockAsync(symbol, qty, options);
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const cancelOrder = useCallback(async (orderId) => {
    setIsSubmitting(true);
    try {
      return await cancelOrderAsync(orderId);
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  return {
    portfolio,
    metrics,
    isSubmitting,
    resetPortfolio,
    buy,
    sell,
    cancelOrder,
  };
}

export default usePortfolio;
