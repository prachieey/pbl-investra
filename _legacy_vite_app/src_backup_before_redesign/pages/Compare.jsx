import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  GitCompareArrows,
  X,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  Sparkles,
  Info,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

import { STOCKS, isUsingMarketSnapshot } from '../data/stocks.js';
import { NEWS_HEADLINES } from '../data/news.js';
import { analyzeAll, summarizeBySymbol } from '../lib/sentiment.js';
import { formatINR, formatPercent } from '../lib/format.js';
import {
  calculatePeriodChange,
  calculateVolatility,
  get52WeekPosition,
  getDistanceFromHigh,
  generateRebasedSeries,
} from '../lib/stockUtils.js';
import { generateCompareInsights } from '../lib/compareInsights.js';

import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import SnapshotBadge from '../components/ui/SnapshotBadge.jsx';
import DemoBadge from '../components/ui/DemoBadge.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

const STORAGE_KEY = 'investra_compare_v1';
const STOCK_COLORS = ['#10B981', '#38BDF8', '#F59E0B'];

const PRESET_EXAMPLES = [
  {
    label: 'TCS vs INFY vs WIPRO',
    subtitle: 'IT Technology Leaders',
    symbols: ['TCS', 'INFY', 'WIPRO'],
  },
  {
    label: 'HDFCBANK vs ICICIBANK vs SBIN',
    subtitle: 'Indian Banking Majors',
    symbols: ['HDFCBANK', 'ICICIBANK', 'SBIN'],
  },
];

// Custom dark tooltip for rebased performance chart
function RebasedChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    return (
      <div className="bg-[#0E0F14]/95 backdrop-blur-xl border border-white/15 p-3 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.85)] text-xs space-y-1.5 min-w-[170px]">
        <p className="text-slate-400 font-medium pb-1 border-b border-white/[0.08]">
          {label}
        </p>
        {payload.map((entry) => {
          const val = Number(entry.value);
          const diff = Math.round((val - 100) * 100) / 100;
          const diffSign = diff >= 0 ? '+' : '';
          return (
            <div key={entry.name} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 truncate">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color }}
                />
                <span className="font-bold text-slate-200">{entry.name}</span>
              </div>
              <div className="flex items-baseline gap-1.5 shrink-0 font-mono">
                <span className="text-slate-300 font-semibold">{val.toFixed(2)}</span>
                <span
                  className={`text-[11px] font-bold ${
                    diff >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  ({diffSign}{diff.toFixed(2)}%)
                </span>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
}

export function Compare() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [range, setRange] = useState('1M'); // '1W' | '1M' | '3M'
  const [selectorQuery, setSelectorQuery] = useState('');

  // 1. Initial State Resolution from URL query and localStorage
  const rawSymbolsParam = searchParams.get('symbols');
  const addParam = searchParams.get('add');

  // Parse valid selected symbols from URL
  const selectedSymbols = useMemo(() => {
    let list = [];
    if (rawSymbolsParam) {
      list = rawSymbolsParam
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s) => STOCKS.some((stock) => stock.symbol === s));
    }
    // De-duplicate & limit to 3
    return Array.from(new Set(list)).slice(0, 3);
  }, [rawSymbolsParam]);

  // Handle ?add=SYMBOL or initial load from localStorage
  useEffect(() => {
    // A. Handling ?add=SYMBOL parameter
    if (addParam) {
      const upperAdd = addParam.trim().toUpperCase();
      const isValid = STOCKS.some((s) => s.symbol === upperAdd);

      let baseList = [...selectedSymbols];
      if (baseList.length === 0) {
        // Fallback to localStorage if no ?symbols= was in the URL
        try {
          const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
          if (Array.isArray(saved)) {
            baseList = saved
              .map((s) => s.toUpperCase())
              .filter((s) => STOCKS.some((st) => st.symbol === s));
          }
        } catch {
          // ignore
        }
      }

      if (isValid && !baseList.includes(upperAdd) && baseList.length < 3) {
        baseList.push(upperAdd);
      }

      const finalList = Array.from(new Set(baseList)).slice(0, 3);
      setSearchParams({ symbols: finalList.join(',') }, { replace: true });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(finalList));
      } catch {
        // ignore
      }
      return;
    }

    // B. If no ?symbols= in URL, restore from localStorage if available
    if (!rawSymbolsParam) {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        if (Array.isArray(saved) && saved.length > 0) {
          const validSaved = saved
            .map((s) => s.toUpperCase())
            .filter((s) => STOCKS.some((st) => st.symbol === s))
            .slice(0, 3);

          if (validSaved.length > 0) {
            setSearchParams({ symbols: validSaved.join(',') }, { replace: true });
          }
        }
      } catch {
        // ignore
      }
    }
  }, [addParam, rawSymbolsParam, selectedSymbols, setSearchParams]);

  // Sync to localStorage whenever selectedSymbols change
  useEffect(() => {
    if (selectedSymbols.length > 0) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedSymbols));
      } catch {
        // ignore
      }
    }
  }, [selectedSymbols]);

  // Array of full stock objects
  const selectedStocks = useMemo(() => {
    return selectedSymbols
      .map((sym) => STOCKS.find((s) => s.symbol === sym))
      .filter(Boolean);
  }, [selectedSymbols]);

  // Selection actions
  const handleAddStock = (sym) => {
    if (selectedSymbols.length >= 3 || selectedSymbols.includes(sym)) return;
    const updated = [...selectedSymbols, sym].slice(0, 3);
    setSearchParams({ symbols: updated.join(',') }, { replace: true });
    setSelectorQuery('');
  };

  const handleRemoveStock = (sym) => {
    const updated = selectedSymbols.filter((s) => s !== sym);
    if (updated.length > 0) {
      setSearchParams({ symbols: updated.join(',') }, { replace: true });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
    } else {
      setSearchParams({}, { replace: true });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
      } catch {
        // ignore
      }
    }
  };

  const handleClearAll = () => {
    setSearchParams({}, { replace: true });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
    } catch {
      // ignore
    }
  };

  const handleLoadExample = (exampleSymbols) => {
    setSearchParams({ symbols: exampleSymbols.join(',') }, { replace: true });
  };

  // Rebased performance data for the Recharts line chart
  const rebasedSeries = useMemo(() => {
    if (selectedStocks.length < 2) return [];
    return generateRebasedSeries(selectedStocks, range);
  }, [selectedStocks, range]);

  // Rule-based deterministic insights
  const compareInsights = useMemo(() => {
    if (selectedStocks.length < 2) return { bullets: [], label: '' };
    return generateCompareInsights(selectedStocks);
  }, [selectedStocks]);

  // Remaining stocks available to add
  const availableToAdd = useMemo(() => {
    return STOCKS.filter((s) => !selectedSymbols.includes(s.symbol));
  }, [selectedSymbols]);

  // Computed sentiment summary map for comparison table
  const sentimentMap = useMemo(() => {
    const analyzed = analyzeAll(NEWS_HEADLINES);
    const summaries = summarizeBySymbol(analyzed);
    const map = {};
    summaries.forEach((s) => {
      map[s.symbol.toUpperCase()] = s;
    });
    return map;
  }, []);

  // Comparison Table row definitions
  const tableRows = useMemo(() => {
    if (selectedStocks.length < 2) return [];

    return [
      {
        id: 'price',
        label: 'Current Price',
        getValue: (s) => s.price,
        format: (s) => formatINR(s.price, true),
        hasBest: false,
      },
      {
        id: 'dayChange',
        label: 'Day Change %',
        getValue: (s) => s.changePercent,
        format: (s) => formatPercent(s.changePercent),
        better: 'higher',
        hasBest: true,
      },
      {
        id: 'return1M',
        label: '1-Month Return %',
        getValue: (s) =>
          calculatePeriodChange((s.history || []).slice(-30)).changePercent,
        format: (s) =>
          formatPercent(
            calculatePeriodChange((s.history || []).slice(-30)).changePercent
          ),
        better: 'higher',
        hasBest: true,
      },
      {
        id: 'return3M',
        label: '3-Month Return %',
        getValue: (s) =>
          calculatePeriodChange((s.history || []).slice(-90)).changePercent,
        format: (s) =>
          formatPercent(
            calculatePeriodChange((s.history || []).slice(-90)).changePercent
          ),
        better: 'higher',
        hasBest: true,
      },
      {
        id: 'volatility',
        label: 'Annualized Volatility',
        getValue: (s) => calculateVolatility(s.history).annualizedPercent,
        format: (s) => `${calculateVolatility(s.history).annualizedPercent}%`,
        better: 'lower',
        hasBest: true,
      },
      {
        id: 'pe',
        label: 'P/E Ratio',
        getValue: (s) =>
          typeof s.pe === 'number' && Number.isFinite(s.pe) && s.pe > 0 ? s.pe : null,
        format: (s) =>
          s.pe !== null && s.pe !== undefined ? `${s.pe}x` : 'N/A',
        better: 'lower',
        hasBest: true,
      },
      {
        id: 'marketCap',
        label: 'Market Capitalization',
        getValue: (s) =>
          typeof s.marketCap === 'number' && Number.isFinite(s.marketCap) && s.marketCap > 0
            ? s.marketCap
            : null,
        format: (s) => s.marketCapLabel || 'N/A',
        better: 'higher',
        hasBest: true,
      },
      {
        id: 'high52',
        label: '52-Week High',
        format: (s) => (s.high52 ? formatINR(s.high52, true) : 'N/A'),
        hasBest: false,
      },
      {
        id: 'low52',
        label: '52-Week Low',
        format: (s) => (s.low52 ? formatINR(s.low52, true) : 'N/A'),
        hasBest: false,
      },
      {
        id: 'distHigh',
        label: 'Distance from 52W High %',
        getValue: (s) => getDistanceFromHigh(s.price, s.high52),
        format: (s) => `${getDistanceFromHigh(s.price, s.high52)}%`,
        better: 'lower',
        hasBest: true,
      },
      {
        id: 'range52',
        label: 'Position in 52W Range',
        customRender: (s) => {
          const pos = get52WeekPosition(s.price, s.low52, s.high52);
          return (
            <div className="flex flex-col items-center gap-1 w-28 mx-auto">
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-400 h-full rounded-full transition-all"
                  style={{ width: `${pos}%` }}
                />
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                {pos}%
              </span>
            </div>
          );
        },
        hasBest: false,
      },
      {
        id: 'sentiment',
        label: 'News Sentiment (sample)',
        getValue: (s) => {
          const item = sentimentMap[s.symbol.toUpperCase()];
          return item ? item.averageScore : 0;
        },
        better: 'higher',
        hasBest: true,
        customRender: (s) => {
          const item = sentimentMap[s.symbol.toUpperCase()];
          const score = item ? item.averageScore : 0;
          const label = item ? item.overallLabel : 'Neutral';
          const isPos = score > 0.15;
          const isNeg = score < -0.15;
          const badgeVariant = isPos ? 'emerald' : isNeg ? 'red' : 'slate';

          return (
            <div className="flex items-center justify-center gap-1.5">
              <Badge variant={badgeVariant} size="sm">
                {label}
              </Badge>
              <span className="font-mono text-xs font-semibold text-slate-300">
                ({score > 0 ? `+${score.toFixed(2)}` : score.toFixed(2)})
              </span>
            </div>
          );
        },
      },
      {
        id: 'sector',
        label: 'Sector',
        customRender: (s) => (
          <Badge variant="slate" size="sm">
            {s.sector}
          </Badge>
        ),
        hasBest: false,
      },
    ];
  }, [selectedStocks, sentimentMap]);

  const hasEnoughStocks = selectedStocks.length >= 2;

  return (
    <div className="space-y-6">
      {/* 1. HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h2 className="text-xl sm:text-2xl font-bold font-heading text-slate-100">
              Compare Investments
            </h2>
            <SnapshotBadge isFallback={!isUsingMarketSnapshot} />
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Side-by-side relative return benchmarking, fundamental multiples, and volatility analysis (up to 3 stocks)
          </p>
        </div>

        {/* Quick Example Triggers in Top Area */}
        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <span className="text-xs text-slate-400 hidden lg:inline">Quick presets:</span>
          {PRESET_EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              onClick={() => handleLoadExample(ex.symbols)}
              className="px-2.5 py-1 rounded-lg text-xs bg-[#0D1322] hover:bg-sky-500/15 border border-sky-500/20 text-sky-300 font-medium transition-all"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. SELECTOR & ACTIVE SELECTION BAR */}
      <Card hoverable={false} className="p-4 space-y-3.5">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Add a stock dropdown */}
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <select
                disabled={selectedSymbols.length >= 3}
                value={selectorQuery}
                onChange={(e) => {
                  if (e.target.value) {
                    handleAddStock(e.target.value);
                  }
                }}
                className="w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm bg-[#091511] border border-emerald-500/25 text-slate-200 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/40 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="">
                  {selectedSymbols.length >= 3
                    ? 'Maximum 3 stocks selected'
                    : '+ Add a stock to compare...'}
                </option>
                {availableToAdd.map((s) => (
                  <option key={s.symbol} value={s.symbol} className="bg-[#0D1322] text-slate-200">
                    {s.symbol} — {s.name} ({s.sector})
                  </option>
                ))}
              </select>
            </div>

            {selectedSymbols.length > 0 && (
              <Button
                onClick={handleClearAll}
                variant="ghost"
                size="sm"
                icon={RotateCcw}
                className="shrink-0 text-slate-400 hover:text-red-300"
              >
                Clear all
              </Button>
            )}
          </div>

          <div className="text-xs text-slate-400 self-end md:self-auto font-mono">
            Selected: <strong className="text-slate-200">{selectedSymbols.length}</strong> / 3
          </div>
        </div>

        {/* Selected Stock Chips Row */}
        {selectedSymbols.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-emerald-500/10">
            {selectedStocks.map((stock, idx) => (
              <div
                key={stock.symbol}
                className="inline-flex items-center gap-2 pl-3 pr-2 py-1 rounded-xl bg-[#091511] border border-emerald-500/25 text-xs text-slate-200 shadow-sm"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: STOCK_COLORS[idx % STOCK_COLORS.length] }}
                />
                <span className="font-heading font-bold text-slate-100">
                  {stock.symbol}
                </span>
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  {stock.name}
                </span>
                <button
                  onClick={() => handleRemoveStock(stock.symbol)}
                  className="p-1 rounded-lg text-slate-400 hover:text-red-300 hover:bg-white/5 transition-colors ml-1"
                  aria-label={`Remove ${stock.symbol}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 3. EMPTY STATE (0 or 1 stocks selected) */}
      {!hasEnoughStocks ? (
        <EmptyState
          icon={GitCompareArrows}
          featureTag="Compare Screen"
          title={
            selectedSymbols.length === 1
              ? `Pick at least 1 more stock (${selectedSymbols[0]} selected)`
              : 'Pick at least 2 stocks to compare'
          }
          description={
            selectedSymbols.length === 1
              ? 'Select 1 or 2 more stocks from the selector above, or choose an example basket below to unlock side-by-side relative performance curves and comparative multiples.'
              : 'Add 2 or 3 large-cap NSE equities to analyze normalized relative price trajectories, P/E valuations, annualized volatility, and 52-week corridors.'
          }
          action={
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 w-full">
              {PRESET_EXAMPLES.map((ex) => (
                <Button
                  key={ex.label}
                  onClick={() => handleLoadExample(ex.symbols)}
                  variant="primary"
                  size="sm"
                  className="w-full sm:w-auto"
                >
                  Load {ex.label}
                </Button>
              ))}
            </div>
          }
        />
      ) : (
        <>
          {/* 4. HEADER CARDS ROW (One per selected stock) */}
          <div
            className={`grid grid-cols-1 ${
              selectedStocks.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
            } gap-4`}
          >
            {selectedStocks.map((stock, idx) => {
              const isPos = stock.change >= 0;
              const color = STOCK_COLORS[idx % STOCK_COLORS.length];

              return (
                <Card
                  key={stock.symbol}
                  hoverable={true}
                  className="p-5 flex flex-col justify-between relative border-emerald-500/25"
                >
                  <div>
                    {/* Top Color Line & Remove Button */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                          style={{ backgroundColor: color }}
                        />
                        <span className="font-heading font-black text-xl text-slate-100 tracking-wide">
                          {stock.symbol}
                        </span>
                        <Badge variant="slate" size="sm">
                          {stock.sector}
                        </Badge>
                      </div>

                      <button
                        onClick={() => handleRemoveStock(stock.symbol)}
                        className="p-1 rounded-lg text-slate-400 hover:text-red-300 hover:bg-white/5 transition-colors"
                        title={`Remove ${stock.symbol}`}
                        aria-label={`Remove ${stock.symbol}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs text-slate-400 truncate mb-3">
                      {stock.name}
                    </p>

                    {/* Price and Day Change */}
                    <div className="flex items-baseline justify-between mb-4">
                      <span className="text-2xl font-bold font-heading text-slate-100 tabular-nums">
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

                    {/* Sparkline */}
                    <div className="py-2 flex items-center justify-between border-t border-emerald-500/10">
                      <span className="text-[10px] text-slate-500">90D Trend</span>
                      <Sparkline
                        data={stock.sparkline}
                        isPositive={isPos}
                        width={90}
                        height={24}
                      />
                    </div>
                  </div>

                  {/* Quick Card Actions */}
                  <div className="mt-4 pt-3 border-t border-emerald-500/15 flex items-center justify-between gap-2">
                    <Button
                      to={`/discover/${stock.symbol}`}
                      variant="outline"
                      size="sm"
                      icon={ExternalLink}
                      className="flex-1 text-xs"
                    >
                      View details
                    </Button>

                    <Button
                      to={`/trading?symbol=${stock.symbol}`}
                      variant="secondary"
                      size="sm"
                      icon={TrendingUp}
                      className="flex-1 text-xs"
                    >
                      Trade
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* 5. PERFORMANCE CHART (REBASED TO 100) */}
          <Card hoverable={false} className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-base font-bold font-heading text-slate-100">
                    {isUsingMarketSnapshot
                      ? 'Relative performance, rebased to 100'
                      : 'Relative performance, rebased to 100 (simulated)'}
                  </h3>
                  <SnapshotBadge
                    isFallback={!isUsingMarketSnapshot}
                    text="Rebased to 100"
                  />
                </div>
                <p className="text-xs text-slate-400">
                  Normalized relative price trajectory starting at 100 for direct performance comparability
                </p>
              </div>

              {/* Range Buttons 1W / 1M / 3M */}
              <div className="flex items-center p-1 rounded-xl bg-[#091511] border border-emerald-500/20 text-xs">
                {['1W', '1M', '3M'].map((btn) => (
                  <button
                    key={btn}
                    onClick={() => setRange(btn)}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                      range === btn
                        ? 'bg-emerald-500/25 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {btn}
                  </button>
                ))}
              </div>
            </div>

            {/* Recharts LineChart */}
            <div className="w-full h-72 sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={rebasedSeries}
                  margin={{ top: 10, right: 15, left: -5, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(16, 185, 129, 0.08)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={{ stroke: 'rgba(16, 185, 129, 0.15)' }}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    dy={6}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={{ stroke: 'rgba(16, 185, 129, 0.15)' }}
                    tick={{ fill: '#64748B', fontSize: 11 }}
                    tickFormatter={(val) => `${Math.round(val)}`}
                    domain={['dataMin - 1', 'dataMax + 1']}
                  />
                  <Tooltip content={<RebasedChartTooltip />} />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    wrapperStyle={{ paddingBottom: '12px', fontSize: '12px' }}
                  />

                  {selectedStocks.map((stock, idx) => (
                    <Line
                      key={stock.symbol}
                      type="monotone"
                      dataKey={stock.symbol}
                      name={stock.symbol}
                      stroke={STOCK_COLORS[idx % STOCK_COLORS.length]}
                      strokeWidth={2.5}
                      dot={false}
                      activeDot={{ r: 5 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 6. COMPARISON TABLE */}
          <Card hoverable={false} className="p-0 overflow-hidden border-emerald-500/25">
            <div className="p-5 pb-3 border-b border-emerald-500/15 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold font-heading text-slate-100">
                  Fundamental & Market Multiples Matrix
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Side-by-side screening with automated relative best value highlights
                </p>
              </div>
              <SnapshotBadge
                isFallback={!isUsingMarketSnapshot}
                text="Side-by-Side"
              />
            </div>

            <div className="overflow-x-auto w-full">
              <table className="w-full text-left text-xs whitespace-nowrap min-w-[620px]">
                <thead className="bg-[#081511] border-b border-emerald-500/15 text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4 w-44 sticky left-0 bg-[#081511] z-10 border-r border-emerald-500/10">
                      Metric
                    </th>
                    {selectedStocks.map((stock, idx) => (
                      <th
                        key={stock.symbol}
                        className="py-3 px-4 text-center font-heading text-sm font-bold text-slate-100"
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: STOCK_COLORS[idx % STOCK_COLORS.length] }}
                          />
                          <span>{stock.symbol}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-emerald-500/10">
                  {tableRows.map((row) => {
                    // Compute "Best" across stocks if this row supports it (strictly ignoring nulls)
                    let bestStockSymbol = null;
                    if (row.hasBest && row.getValue) {
                      const values = selectedStocks
                        .map((s) => ({
                          symbol: s.symbol,
                          val: row.getValue(s),
                        }))
                        .filter(
                          (v) =>
                            typeof v.val === 'number' && Number.isFinite(v.val)
                        );

                      if (values.length > 0) {
                        if (row.better === 'higher') {
                          const maxVal = Math.max(...values.map((v) => v.val));
                          const winner = values.find((v) => v.val === maxVal);
                          bestStockSymbol = winner ? winner.symbol : null;
                        } else if (row.better === 'lower') {
                          const minVal = Math.min(...values.map((v) => v.val));
                          const winner = values.find((v) => v.val === minVal);
                          bestStockSymbol = winner ? winner.symbol : null;
                        }
                      }
                    }

                    return (
                      <tr
                        key={row.id}
                        className="hover:bg-emerald-500/5 transition-colors"
                      >
                        {/* Sticky Metric Name Column */}
                        <td className="py-3 px-4 font-medium text-slate-300 sticky left-0 bg-[#0A1713] z-10 border-r border-emerald-500/10">
                          {row.label}
                        </td>

                        {/* Stock Values */}
                        {selectedStocks.map((stock) => {
                          const isBest =
                            row.hasBest && bestStockSymbol === stock.symbol;

                          return (
                            <td
                              key={stock.symbol}
                              className={`py-3 px-4 text-center font-mono transition-colors ${
                                isBest
                                  ? 'bg-emerald-500/10 text-emerald-300 font-bold'
                                  : 'text-slate-200'
                              }`}
                            >
                              <div className="inline-flex items-center justify-center gap-1.5">
                                {row.customRender ? (
                                  row.customRender(stock)
                                ) : (
                                  <span>{row.format(stock)}</span>
                                )}
                                {isBest && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/20 text-emerald-300 font-bold uppercase tracking-wider border border-emerald-400/30">
                                    Best
                                  </span>
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footnote */}
            <div className="p-3.5 bg-[#081511] border-t border-emerald-500/10 flex items-center justify-between text-[11px] text-slate-400 flex-wrap gap-2">
              <span className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  Highlights are a simple screen, not a recommendation. A lower P/E is not always better. News sentiment reflects rule-based keyword scoring of sample headlines.
                </span>
              </span>
              <span className="text-slate-500">
                Data generated deterministically
              </span>
            </div>
          </Card>

          {/* 7. COMPARISON SUMMARY CARD */}
          <Card
            hoverable={false}
            className="p-5 sm:p-6 bg-gradient-to-br from-[#102922] via-[#0E201B] to-[#0A1713] border-emerald-500/30 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-emerald-500/15">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-heading text-slate-100">
                    Investra Comparative Intelligence Summary
                  </h3>
                  <p className="text-xs text-slate-400">
                    Algorithmic synthesis across {selectedSymbols.join(' vs ')}
                  </p>
                </div>
              </div>

              <DemoBadge text={compareInsights.label} variant="amber" />
            </div>

            {/* Plain-English Bullets */}
            <div className="space-y-2.5">
              {compareInsights.bullets.map((point, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-2 shrink-0 shadow-[0_0_6px_#10B981]" />
                  <p className="leading-relaxed">{point}</p>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-emerald-500/10 flex items-center justify-between text-[11px] text-slate-400">
              <span>Rule-based quantitative model • Snapshot-derived metrics</span>
              <span className="text-slate-500">Updated: Current session</span>
            </div>
          </Card>

          {/* Footer Disclaimer */}
          <div className="p-3.5 rounded-xl bg-[#081310] border border-emerald-500/15 text-center text-xs text-slate-400 mt-6">
            Market data: delayed snapshot • News and finfluencers: sample data • Not financial advice
          </div>
        </>
      )}
    </div>
  );
}

export default Compare;
