/**
 * Personal Watchlist Page (`src/pages/WatchlistPage.jsx`) — Route: `/watchlist`
 *
 * Purpose:
 *   Displays the user's starred NSE stocks with live/snapshot prices, day change,
 *   and quick links to Stock Detail, Compare, or Paper Trading.
 *   Synced to MongoDB via `/api/watchlist` (or localStorage in Demo Mode) through `useWatchlist()`.
 */

import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Star,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Compass,
  GitCompareArrows,
  Trash2,
} from 'lucide-react';
import { STOCKS } from '../data/stocks.js';
import { useWatchlist } from '../hooks/useWatchlist.js';
import { useMarketData } from '../hooks/useMarketData.js';
import { useAuth } from '../hooks/useAuth.js';
import { formatINR, formatPercent } from '../utils/format.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import DataTag from '../components/ui/DataTag.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

export function WatchlistPage() {
  const { watchlist, toggle } = useWatchlist();
  const { version: marketVersion } = useMarketData();
  const { isDemo } = useAuth();

  const watchedStocks = useMemo(() => {
    void marketVersion;
    const set = new Set(watchlist.map((s) => s.toUpperCase()));
    return STOCKS.filter((st) => set.has(st.symbol));
  }, [watchlist, marketVersion]);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 mb-1 flex-wrap">
            <h1 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB]">
              Personal Watchlist
            </h1>
            <DataTag
              type={isDemo ? 'simulated' : 'snapshot'}
              label={isDemo ? 'Simulated Demo Watchlist' : `${watchedStocks.length} Tracked`}
            />
          </div>
          <p className="text-xs text-[#A3ADC2]">
            {isDemo
              ? 'Simulated watchlist in Demo Mode. Register an account to save your personal watchlist permanently.'
              : 'Your starred NSE large-cap equities synced privately to your Investra account.'}
          </p>
        </div>

        <Button to="/discover" variant="secondary" size="sm" icon={Compass}>
          Browse Screener
        </Button>
      </div>

      {watchedStocks.length === 0 ? (
        <EmptyState
          icon={Star}
          title="Your Watchlist is Empty"
          description="Star NSE stocks from the Equities Screener or any Stock Detail page to monitor price action and jump into paper trades quickly."
          action={
            <Button to="/discover" variant="primary" size="sm" icon={Compass}>
              Explore Equities
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {watchedStocks.map((stock) => {
            const isPos = stock.change >= 0;
            return (
              <Card key={stock.symbol} hoverable={true} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        to={`/discover/${stock.symbol}`}
                        className="font-mono text-base font-semibold text-[#F2F5FB] hover:text-[#6C9CF5] transition-colors"
                      >
                        {stock.symbol}
                      </Link>
                      <p className="text-xs text-[#A3ADC2] truncate max-w-[200px]">{stock.name}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggle(stock.symbol)}
                      title="Remove from watchlist"
                      aria-label={`Remove ${stock.symbol} from watchlist`}
                      className="p-1.5 rounded-lg text-[#F5B84B] hover:text-[#FF5C70] hover:bg-[#FF5C70]/12 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-2xl text-[#F2F5FB] tabular-nums">
                      {formatINR(stock.price, true)}
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums inline-flex items-center gap-0.5 ${
                        isPos ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
                      }`}
                    >
                      {isPos ? (
                        <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      )}
                      {formatPercent(stock.changePercent)}
                    </span>
                  </div>

                  <div className="pt-1">
                    <Sparkline data={stock.sparkline} isPositive={isPos} width={220} height={34} />
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
                  <Link
                    to={`/trading?symbol=${stock.symbol}`}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] text-[#030407] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
                  >
                    <TrendingUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Trade</span>
                  </Link>
                  <Link
                    to={`/compare?add=${stock.symbol}`}
                    className="py-2 px-3 rounded-xl glass-2 hover:border-[#3C7BEA]/50 text-[#A3ADC2] hover:text-[#F2F5FB] text-xs inline-flex items-center gap-1.5 transition-all"
                  >
                    <GitCompareArrows className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Compare</span>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default WatchlistPage;
