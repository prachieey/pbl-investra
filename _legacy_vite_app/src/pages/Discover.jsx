/**
 * Discover Stocks Page (`src/pages/Discover.jsx`) — Route: `/discover`
 *
 * Purpose:
 *   Searchable, filterable, and sortable explorer for all 16 NSE large-cap equities.
 *   Supports sector filtering, grid/list view toggle, 52-week range position bars,
 *   starring stocks to the Watchlist (`useWatchlist`), and jumping to Stock Details or Compare.
 */

import React, { useMemo } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Star,
  LayoutGrid,
  List as ListIcon,
  ArrowUpRight,
  ArrowDownRight,
  RotateCcw,
  GitCompareArrows,
} from 'lucide-react';

import { STOCKS } from '../data/stocks.js';
import { formatINR, formatPercent } from '../utils/format.js';
import { filterAndSortStocks, get52WeekPosition } from '../utils/stockUtils.js';
import { useWatchlist } from '../hooks/useWatchlist.js';
import { useMarketData } from '../hooks/useMarketData.js';
import { useAuth } from '../hooks/useAuth.js';

import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import DataTag from '../components/ui/DataTag.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

const SORT_OPTIONS = [
  { value: 'gainers', label: 'Top Gainers' },
  { value: 'losers', label: 'Top Pullbacks' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'market_cap', label: 'Market Cap (Highest)' },
  { value: 'pe_asc', label: 'Lowest P/E' },
  { value: 'name_asc', label: 'Name (A to Z)' },
];

export function Discover() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { watchlist, toggle, isStarred } = useWatchlist();
  const { version: marketVersion } = useMarketData();
  const { hasAccess, openLoginPrompt } = useAuth();

  const handleWatchlistToggle = (symbol) => {
    if (!hasAccess) {
      openLoginPrompt({
        featureName: 'Personal Watchlist',
        redirectTo: `/discover${searchParams.toString() ? `?${searchParams.toString()}` : ''}`,
      });
      return;
    }
    toggle(symbol);
  };

  const searchQuery = searchParams.get('q') || '';
  const selectedSector = searchParams.get('sector') || 'All';
  const selectedSort = searchParams.get('sort') || 'gainers';
  const selectedMovement = searchParams.get('movement') || 'all';
  const watchlistOnly = searchParams.get('watchlist') === 'true';
  const viewMode = searchParams.get('view') || 'grid';

  const sectors = useMemo(() => {
    const list = Array.from(new Set(STOCKS.map((s) => s.sector))).sort();
    return ['All', ...list];
  }, []);

  const updateParam = (key, value) => {
    const updated = new URLSearchParams(searchParams);
    if (!value || value === 'All' || value === 'all' || value === false) {
      updated.delete(key);
    } else {
      updated.set(key, String(value));
    }
    setSearchParams(updated, { replace: true });
  };

  const handleClearFilters = () => {
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const filteredStocks = useMemo(() => {
    void marketVersion;
    return filterAndSortStocks(STOCKS, {
      query: searchQuery,
      sector: selectedSector,
      movement: selectedMovement,
      sort: selectedSort,
      watchlistOnly,
      watchlist,
    });
  }, [searchQuery, selectedSector, selectedMovement, selectedSort, watchlistOnly, watchlist, marketVersion]);

  return (
    <div className="space-y-6">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#F2F5FB] tracking-tight">
              Equities Screener
            </h2>
            <DataTag type="snapshot" />
          </div>
          <p className="text-xs sm:text-sm text-[#A3ADC2] font-sans">
            Curated universe of 16 liquid NSE large-caps with closing snapshot histories
          </p>
        </div>
      </div>

      {/* 2. REFINED FILTER TOOLBAR IN GLASS-2 */}
      <div className="glass-2 p-4 sm:p-5 space-y-4">
        {/* Top Controls: Search, Sort, Watchlist Toggle, View Switcher */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#6B7690] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder="Search ticker, company name, or sector..."
              aria-label="Filter stocks"
              className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-[#080B12] border border-white/[0.08] text-[#F2F5FB] placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all font-sans"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap justify-between sm:justify-end">
            {/* Sort Dropdown */}
            <select
              value={selectedSort}
              onChange={(e) => updateParam('sort', e.target.value)}
              aria-label="Sort by"
              className="px-3 py-2 rounded-xl text-xs bg-[#080B12] border border-white/[0.08] text-[#F2F5FB] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 font-sans cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-[#080B12] text-[#F2F5FB]">
                  {opt.label}
                </option>
              ))}
            </select>

            {/* Watchlist Filter Chip */}
            <button
              onClick={() => {
                if (!hasAccess) {
                  openLoginPrompt({
                    featureName: 'Personal Watchlist',
                    redirectTo: '/discover?watchlist=true',
                  });
                  return;
                }
                updateParam('watchlist', !watchlistOnly);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-sans font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                watchlistOnly
                  ? 'bg-[#F5B84B]/12 text-[#F5B84B] border border-[#F5B84B]/30'
                  : 'bg-white/[0.03] text-[#A3ADC2] hover:text-[#F2F5FB] border border-white/10'
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  watchlistOnly ? 'fill-[#F5B84B] text-[#F5B84B]' : 'text-[#A3ADC2]'
                }`}
                strokeWidth={1.5}
              />
              <span>Watchlist{hasAccess ? ` (${watchlist.length})` : ''}</span>
            </button>

            {/* View Mode Toggle */}
            <div className="flex items-center p-0.5 rounded-xl bg-[#080B12] border border-white/[0.08]">
              <button
                onClick={() => updateParam('view', 'grid')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#1558c9]/25 text-[#6C9CF5]'
                    : 'text-[#6B7690] hover:text-[#F2F5FB]'
                }`}
                title="Grid view"
                aria-label="Grid view"
              >
                <LayoutGrid className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <button
                onClick={() => updateParam('view', 'table')}
                className={`p-1.5 rounded-lg transition-colors ${
                  viewMode === 'table'
                    ? 'bg-[#1558c9]/25 text-[#6C9CF5]'
                    : 'text-[#6B7690] hover:text-[#F2F5FB]'
                }`}
                title="Table view"
                aria-label="Table view"
              >
                <ListIcon className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal Scrolling Sector Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 no-scrollbar text-xs">
          {sectors.map((sec) => {
            const active = selectedSector === sec;
            return (
              <button
                key={sec}
                onClick={() => updateParam('sector', sec)}
                className={`px-3 py-1.5 rounded-full text-xs font-sans whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1558c9] text-[#F2F5FB] font-semibold border border-[#3C7BEA]/60 shadow-[0_2px_12px_rgba(21,88,201,0.3)]'
                    : 'bg-white/[0.03] text-[#A3ADC2] hover:text-[#F2F5FB] hover:bg-white/[0.06] border border-white/[0.06]'
                }`}
              >
                {sec}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. RESULT STATUS BAR */}
      <div className="flex items-center justify-between text-xs text-[#A3ADC2] px-1 font-mono">
        <div>
          Showing <span className="text-[#F2F5FB] font-medium">{filteredStocks.length}</span> of{' '}
          <span className="text-[#F2F5FB] font-medium">{STOCKS.length}</span> covered equities
        </div>

        {(searchQuery ||
          selectedSector !== 'All' ||
          selectedMovement !== 'all' ||
          watchlistOnly) && (
          <button
            onClick={handleClearFilters}
            className="flex items-center gap-1.5 text-[#6C9CF5] hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
            <span>Reset filters</span>
          </button>
        )}
      </div>

      {/* 4. RESULTS VIEW (GRID OR AIRY TABLE) */}
      {filteredStocks.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No equities match your filters"
          description="Adjust your search query, sector selection, or clear the watchlist filter to discover covered stocks."
          action={
            <Button
              onClick={handleClearFilters}
              variant="secondary"
              size="sm"
            >
              Reset All Filters
            </Button>
          }
        />
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredStocks.map((stock) => {
            const isPos = stock.change >= 0;
            const starred = isStarred(stock.symbol);

            return (
              <Link
                key={stock.symbol}
                to={`/discover/${stock.symbol}`}
                className="group block focus:outline-none"
              >
                <Card
                  hoverable={true}
                  className="p-5 flex flex-col justify-between h-full group-hover:border-[#3C7BEA]/45 relative"
                >
                  <div>
                    {/* Top Row: Symbol, Actions */}
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono font-medium text-base text-[#F2F5FB] group-hover:text-[#6C9CF5] transition-colors">
                        {stock.symbol}
                      </span>

                      <div className="flex items-center gap-1">
                        {/* Compare Button */}
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            navigate(`/compare?add=${stock.symbol}`);
                          }}
                          className="p-1 rounded-lg text-[#6B7690] hover:text-[#6C9CF5] hover:bg-white/[0.04] transition-all"
                          title={`Compare ${stock.symbol}`}
                          aria-label={`Compare ${stock.symbol}`}
                        >
                          <GitCompareArrows className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>

                        {/* Watchlist Star Button */}
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleWatchlistToggle(stock.symbol);
                          }}
                          className="p-1 rounded-lg text-[#6B7690] hover:text-[#F5B84B] hover:bg-white/[0.04] transition-all"
                          title={starred ? 'Remove from watchlist' : 'Add to watchlist'}
                          aria-label={`Toggle watchlist for ${stock.symbol}`}
                        >
                          <Star
                            className={`w-3.5 h-3.5 transition-colors ${
                              starred
                                ? 'fill-[#F5B84B] text-[#F5B84B]'
                                : 'text-[#6B7690]'
                            }`}
                            strokeWidth={1.5}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Company name */}
                    <p className="text-xs text-[#A3ADC2] truncate mb-2 font-sans">
                      {stock.name}
                    </p>

                    {/* Sector as quiet text (not a boxed badge) & P/E */}
                    <div className="flex items-center justify-between gap-2 mb-4 font-mono text-[11px] text-[#6B7690]">
                      <span>{stock.sector}</span>
                      <span>P/E {stock.pe ?? 'N/A'}</span>
                    </div>

                    {/* Large Mono Price and Signed Delta */}
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-xl font-normal text-[#F2F5FB] tabular-nums">
                        {formatINR(stock.price, true)}
                      </span>

                      <span
                        className={`font-mono text-xs tabular-nums flex items-center gap-0.5 ${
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
                  </div>

                  {/* Sparkline trend */}
                  <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between">
                    <span className="text-[10px] font-mono text-[#6B7690]">{stock.marketCapLabel}</span>
                    <Sparkline
                      data={stock.sparkline}
                      isPositive={isPos}
                      width={85}
                      height={24}
                    />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      ) : (
        /* AIRY TABLE VIEW (No zebra noise, hairline dividers, mono numbers right-aligned) */
        <div className="glass-1 overflow-hidden p-0">
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs whitespace-nowrap min-w-[760px]">
              <thead className="bg-[#080B12]/95 border-b border-white/[0.06] text-[#6B7690] font-mono uppercase text-[10px] tracking-[0.08em] sticky top-0 z-10 backdrop-blur-md">
                <tr>
                  <th className="py-3.5 px-4 w-10 text-center">★</th>
                  <th className="py-3.5 px-4">Symbol & Name</th>
                  <th className="py-3.5 px-4">Sector</th>
                  <th className="py-3.5 px-4 text-right">Price</th>
                  <th className="py-3.5 px-4 text-right">Day Change</th>
                  <th className="py-3.5 px-4 text-right">P/E</th>
                  <th className="py-3.5 px-4 text-right">Market Cap</th>
                  <th className="py-3.5 px-4 text-center">52W Range Position</th>
                  <th className="py-3.5 px-4 text-center">90D Trend</th>
                  <th className="py-3.5 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04] font-mono">
                {filteredStocks.map((stock) => {
                  const isPos = stock.change >= 0;
                  const starred = isStarred(stock.symbol);
                  const pos52 = get52WeekPosition(stock.price, stock.low52, stock.high52);

                  return (
                    <tr
                      key={stock.symbol}
                      onClick={() => navigate(`/discover/${stock.symbol}`)}
                      className="hover:bg-[#1558c9]/[0.06] transition-colors group cursor-pointer"
                    >
                      {/* Star Button */}
                      <td
                        className="py-3.5 px-4 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleWatchlistToggle(stock.symbol)}
                          className="p-1 rounded text-[#6B7690] hover:text-[#F5B84B] transition-colors"
                          title={starred ? 'Remove star' : 'Star stock'}
                          aria-label={`Star ${stock.symbol}`}
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              starred ? 'fill-[#F5B84B] text-[#F5B84B]' : ''
                            }`}
                            strokeWidth={1.5}
                          />
                        </button>
                      </td>

                      {/* Symbol & Name */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-medium text-[#F2F5FB] group-hover:text-[#6C9CF5] transition-colors">
                          {stock.symbol}
                        </div>
                        <div className="font-sans text-[11px] text-[#A3ADC2] truncate max-w-[150px]">
                          {stock.name}
                        </div>
                      </td>

                      {/* Sector as quiet text */}
                      <td className="py-3.5 px-4 font-sans text-[#A3ADC2]">
                        {stock.sector}
                      </td>

                      {/* Price */}
                      <td className="py-3.5 px-4 text-right font-medium text-[#F2F5FB] tabular-nums">
                        {formatINR(stock.price, true)}
                      </td>

                      {/* Day Change */}
                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <span className={isPos ? 'text-[#d4ff24]' : 'text-[#FF5C70]'}>
                          {isPos ? `+${stock.change.toFixed(2)}` : stock.change.toFixed(2)} ({formatPercent(stock.changePercent)})
                        </span>
                      </td>

                      {/* P/E */}
                      <td className="py-3.5 px-4 text-right text-[#A3ADC2] tabular-nums">
                        {stock.pe ?? 'N/A'}
                      </td>

                      {/* Market Cap */}
                      <td className="py-3.5 px-4 text-right text-[#A3ADC2]">
                        {stock.marketCapLabel}
                      </td>

                      {/* 52W Range Position Bar */}
                      <td className="py-3.5 px-4">
                        <div className="w-24 mx-auto">
                          <div className="h-1 bg-white/[0.08] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#3C7BEA] rounded-full"
                              style={{ width: `${Math.min(100, Math.max(0, pos52))}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[9px] text-[#6B7690] mt-1 font-mono">
                            <span>₹{stock.low52}</span>
                            <span>₹{stock.high52}</span>
                          </div>
                        </div>
                      </td>

                      {/* Trend Sparkline */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex justify-center">
                          <Sparkline
                            data={stock.sparkline}
                            isPositive={isPos}
                            width={75}
                            height={20}
                          />
                        </div>
                      </td>

                      {/* Action */}
                      <td
                        className="py-3.5 px-4 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => navigate(`/compare?add=${stock.symbol}`)}
                          className="p-1.5 rounded-lg text-[#6B7690] hover:text-[#6C9CF5] hover:bg-white/[0.04] transition-colors"
                          title="Compare with another equity"
                        >
                          <GitCompareArrows className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default Discover;
