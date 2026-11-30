import React, { useMemo } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  Star,
  LayoutGrid,
  List as ListIcon,
  ArrowUpRight,
  ArrowDownRight,
  X,
  RotateCcw,
  ExternalLink,
  GitCompareArrows,
} from 'lucide-react';

import { STOCKS, isUsingMarketSnapshot } from '../data/stocks.js';
import { formatINR, formatPercent } from '../lib/format.js';
import { filterAndSortStocks, get52WeekPosition } from '../lib/stockUtils.js';
import { useWatchlist } from '../hooks/useWatchlist.js';

import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import SnapshotBadge from '../components/ui/SnapshotBadge.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

const SORT_OPTIONS = [
  { value: 'gainers', label: 'Top Gainers' },
  { value: 'losers', label: 'Top Losers' },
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

  // Read state from URL query params
  const searchQuery = searchParams.get('q') || '';
  const selectedSector = searchParams.get('sector') || 'All';
  const selectedSort = searchParams.get('sort') || 'gainers';
  const selectedMovement = searchParams.get('movement') || 'all'; // 'all' | 'gainers' | 'losers'
  const watchlistOnly = searchParams.get('watchlist') === 'true';
  const viewMode = searchParams.get('view') || 'grid'; // 'grid' | 'table'

  // Extract distinct sectors from STOCKS
  const sectors = useMemo(() => {
    const list = Array.from(new Set(STOCKS.map((s) => s.sector))).sort();
    return ['All', ...list];
  }, []);

  // Update query params helper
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

  // Filter and sort stocks
  const filteredStocks = useMemo(() => {
    return filterAndSortStocks(STOCKS, {
      query: searchQuery,
      sector: selectedSector,
      movement: selectedMovement,
      sort: selectedSort,
      watchlistOnly,
      watchlist,
    });
  }, [searchQuery, selectedSector, selectedMovement, selectedSort, watchlistOnly, watchlist]);

  return (
    <div className="space-y-6">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h2 className="text-xl sm:text-2xl font-bold font-heading text-slate-100">
              Discover Stocks
            </h2>
            <SnapshotBadge isFallback={!isUsingMarketSnapshot} />
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Screen, filter, and analyze large-cap NSE equities with delayed snapshot market intelligence
          </p>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center p-1 rounded-xl bg-[#0B1814] border border-emerald-500/20">
            <button
              onClick={() => updateParam('view', 'grid')}
              className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                viewMode === 'grid'
                  ? 'bg-emerald-500/20 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Grid View"
              aria-label="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">Grid</span>
            </button>
            <button
              onClick={() => updateParam('view', 'table')}
              className={`p-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${
                viewMode === 'table'
                  ? 'bg-emerald-500/20 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Table View"
              aria-label="Table view"
            >
              <ListIcon className="w-4 h-4" />
              <span className="hidden sm:inline">Table</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. SEARCH & CONTROLS BAR */}
      <Card hoverable={false} className="p-4 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Instant Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder="Search by symbol or company name (e.g. INFY, Reliance, Bank)..."
              aria-label="Filter stocks by symbol or name"
              className="w-full pl-10 pr-10 py-2 rounded-xl text-sm bg-[#091511] border border-emerald-500/20 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/40 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => updateParam('q', '')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-0.5 rounded-md"
                aria-label="Clear search query"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
            {/* Sort Dropdown */}
            <div className="flex items-center gap-1.5 bg-[#091511] px-3 py-1.5 rounded-xl border border-emerald-500/20 text-xs">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <label htmlFor="sort-select" className="text-slate-400 text-[11px] sr-only">
                Sort by
              </label>
              <select
                id="sort-select"
                value={selectedSort}
                onChange={(e) => updateParam('sort', e.target.value)}
                className="bg-transparent text-slate-200 text-xs focus:outline-none cursor-pointer"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#0D1322] text-slate-200">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Movement Pill Buttons: All / Gainers / Losers */}
            <div className="flex items-center p-1 rounded-xl bg-[#091511] border border-emerald-500/20 text-xs">
              <button
                onClick={() => updateParam('movement', 'all')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  selectedMovement === 'all'
                    ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All
              </button>
              <button
                onClick={() => updateParam('movement', 'gainers')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  selectedMovement === 'gainers'
                    ? 'bg-emerald-500/25 text-emerald-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Gainers
              </button>
              <button
                onClick={() => updateParam('movement', 'losers')}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  selectedMovement === 'losers'
                    ? 'bg-red-500/25 text-red-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Pullbacks
              </button>
            </div>

            {/* Watchlist Toggle */}
            <button
              onClick={() => updateParam('watchlist', !watchlistOnly)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                watchlistOnly
                  ? 'bg-amber-500/20 text-sky-300 border-amber-500/40 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                  : 'bg-[#091511] text-slate-400 hover:text-slate-200 border-emerald-500/20'
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  watchlistOnly ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                }`}
              />
              <span>Starred ({watchlist.length})</span>
            </button>
          </div>
        </div>

        {/* Sector Filter Chips */}
        <div className="pt-2 border-t border-emerald-500/10 flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-[11px] text-slate-400 font-medium shrink-0 mr-1">Sector:</span>
          {sectors.map((sec) => {
            const isSelected = selectedSector === sec;
            return (
              <button
                key={sec}
                onClick={() => updateParam('sector', sec)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  isSelected
                    ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                    : 'bg-[#091511] text-slate-400 hover:text-slate-200 hover:bg-emerald-500/10 border border-emerald-500/15'
                }`}
              >
                {sec}
              </button>
            );
          })}
        </div>
      </Card>

      {/* 3. RESULT STATUS BAR */}
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <div>
          Showing <span className="font-bold text-slate-200">{filteredStocks.length}</span> of{' '}
          <span className="font-bold text-slate-200">{STOCKS.length}</span> covered stocks
        </div>

        {(searchQuery ||
          selectedSector !== 'All' ||
          selectedMovement !== 'all' ||
          watchlistOnly) && (
          <button
            onClick={handleClearFilters}
            className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset filters</span>
          </button>
        )}
      </div>

      {/* 4. RESULTS VIEW (GRID OR TABLE) */}
      {filteredStocks.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No stocks match your filters"
          description="Try adjusting your search terms, changing the sector filter, or clearing the watchlist filter to discover covered NSE equities."
          featureTag="Filter Reset"
          action={
            <Button
              onClick={handleClearFilters}
              variant="secondary"
              size="md"
            >
              Clear filters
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
                  className="p-4 flex flex-col justify-between h-full group-hover:border-emerald-500/40 relative"
                >
                  {/* Top Row: Symbol, Watchlist Star, DemoBadge */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-heading font-bold text-base text-slate-100 group-hover:text-emerald-300 transition-colors">
                          {stock.symbol}
                        </span>
                        <SnapshotBadge isFallback={stock.isFallback} />
                      </div>

                      <div className="flex items-center gap-1">
                        {/* Compare Button */}
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            navigate(`/compare?add=${stock.symbol}`);
                          }}
                          className="p-1 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-all"
                          title={`Compare ${stock.symbol}`}
                          aria-label={`Compare ${stock.symbol}`}
                        >
                          <GitCompareArrows className="w-4 h-4" />
                        </button>

                        {/* Watchlist Star Button */}
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            toggle(stock.symbol);
                          }}
                          className="p-1 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-white/5 transition-all"
                          title={starred ? 'Remove from watchlist' : 'Add to watchlist'}
                          aria-label={`Toggle watchlist for ${stock.symbol}`}
                        >
                          <Star
                            className={`w-4 h-4 transition-colors ${
                              starred
                                ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(245,158,11,0.5)]'
                                : 'text-slate-400 hover:text-sky-300'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-400 truncate mb-2.5">
                      {stock.name}
                    </p>

                    <div className="flex items-center justify-between gap-2 mb-3">
                      <Badge variant="slate" size="sm">
                        {stock.sector}
                      </Badge>
                      <span className="text-[11px] text-slate-400 font-mono">
                        P/E {stock.pe !== null && stock.pe !== undefined ? stock.pe : 'N/A'}
                      </span>
                    </div>

                    {/* Price and Day Change */}
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-lg font-bold font-heading text-slate-100 tabular-nums">
                        {formatINR(stock.price, true)}
                      </span>

                      <span
                        className={`text-xs font-semibold tabular-nums flex items-center gap-0.5 ${
                          isPos ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {isPos ? (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5" />
                        )}
                        {formatPercent(stock.changePercent)}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Stats & Mini Sparkline */}
                  <div className="mt-4 pt-3 border-t border-emerald-500/10 flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="text-[10px] text-slate-400">Market Cap</span>
                      <span className="text-xs font-semibold text-slate-300">
                        {stock.marketCapLabel}
                      </span>
                    </div>

                    <Sparkline
                      data={stock.sparkline}
                      isPositive={isPos}
                      width={90}
                      height={26}
                    />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW (Horizontal scroll inside container on mobile) */
        <Card hoverable={false} className="p-0 overflow-hidden border-emerald-500/20">
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs whitespace-nowrap min-w-[760px]">
              <thead className="bg-[#081511] border-b border-emerald-500/15 text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="py-3 px-4 w-10 text-center">★</th>
                  <th className="py-3 px-4">Symbol & Name</th>
                  <th className="py-3 px-4">Sector</th>
                  <th className="py-3 px-4 text-right">Price</th>
                  <th className="py-3 px-4 text-right">Day Change</th>
                  <th className="py-3 px-4 text-right">P/E</th>
                  <th className="py-3 px-4 text-right">Market Cap</th>
                  <th className="py-3 px-4 text-center">52W Position</th>
                  <th className="py-3 px-4 text-center">Trend</th>
                  <th className="py-3 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-500/10">
                {filteredStocks.map((stock) => {
                  const isPos = stock.change >= 0;
                  const starred = isStarred(stock.symbol);
                  const pos52 = get52WeekPosition(stock.price, stock.low52, stock.high52);

                  return (
                    <tr
                      key={stock.symbol}
                      className="hover:bg-emerald-500/5 transition-colors group cursor-pointer"
                    >
                      {/* Star Button */}
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => toggle(stock.symbol)}
                          className="p-1 rounded text-slate-400 hover:text-amber-400 transition-colors"
                          title={starred ? 'Remove star' : 'Star stock'}
                          aria-label={`Star ${stock.symbol}`}
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              starred ? 'fill-amber-400 text-amber-400' : 'text-slate-500'
                            }`}
                          />
                        </button>
                      </td>

                      {/* Symbol & Name */}
                      <td className="py-3 px-4">
                        <Link
                          to={`/discover/${stock.symbol}`}
                          className="flex flex-col group-hover:text-emerald-300"
                        >
                          <span className="font-heading font-bold text-sm text-slate-100 group-hover:text-emerald-300">
                            {stock.symbol}
                          </span>
                          <span className="text-[11px] text-slate-400 truncate max-w-[180px]">
                            {stock.name}
                          </span>
                        </Link>
                      </td>

                      {/* Sector */}
                      <td className="py-3 px-4">
                        <Badge variant="slate" size="sm">
                          {stock.sector}
                        </Badge>
                      </td>

                      {/* Price */}
                      <td className="py-3 px-4 text-right font-heading font-bold text-slate-200 tabular-nums">
                        {formatINR(stock.price, true)}
                      </td>

                      {/* Change % */}
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
                            isPos ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {isPos ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          {formatPercent(stock.changePercent)}
                        </span>
                      </td>

                      {/* P/E */}
                      <td className="py-3 px-4 text-right font-mono text-slate-300">
                        {stock.pe !== null && stock.pe !== undefined ? `${stock.pe}x` : 'N/A'}
                      </td>

                      {/* Market Cap */}
                      <td className="py-3 px-4 text-right font-medium text-slate-300">
                        {stock.marketCapLabel || 'N/A'}
                      </td>

                      {/* 52W Range Indicator */}
                      <td className="py-3 px-4 text-center">
                        <div className="flex flex-col items-center gap-1 w-24 mx-auto">
                          <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden relative">
                            <div
                              className="bg-emerald-400 h-full rounded-full transition-all"
                              style={{ width: `${pos52}%` }}
                            />
                          </div>
                          <div className="flex justify-between w-full text-[9px] text-slate-400 tabular-nums">
                            <span>₹{Math.round(stock.low52)}</span>
                            <span>₹{Math.round(stock.high52)}</span>
                          </div>
                        </div>
                      </td>

                      {/* Sparkline */}
                      <td className="py-3 px-4 text-center">
                        <div className="flex justify-center">
                          <Sparkline
                            data={stock.sparkline}
                            isPositive={isPos}
                            width={75}
                            height={22}
                          />
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 text-center">
                        <Link
                          to={`/discover/${stock.symbol}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 transition-all"
                        >
                          <span>Analyze</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Footer Disclaimer */}
      <div className="p-3.5 rounded-xl bg-[#081310] border border-emerald-500/15 text-center text-xs text-slate-400">
        Market data: delayed snapshot • News and finfluencers: sample data • Not financial advice
      </div>
    </div>
  );
}

export default Discover;
