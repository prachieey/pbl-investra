import { useState, useEffect, useCallback } from 'react';
import {
  getMarketDataState,
  subscribeMarketData,
  refreshMarketData,
} from '../stores/liveMarketStore.js';

export function useMarketData() {
  const [marketState, setMarketState] = useState(() => getMarketDataState());

  useEffect(() => {
    return subscribeMarketData((nextState) => {
      setMarketState(nextState);
    });
  }, []);

  const refresh = useCallback((options = { force: true }) => {
    return refreshMarketData(options);
  }, []);

  return {
    ...marketState,
    refresh,
  };
}

export default useMarketData;
