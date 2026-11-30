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
import { useMarketData } from '../hooks/useMarketData.js';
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
import Button from '../components/ui/Button.jsx';
import { DataTag } from '../components/ui/DataTag.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

const STORAGE_KEY = 'investra_compare_v1';
// Consistent institutional palette: Emerald, Champagne, Periwinkle
const STOCK_COLORS = ['#d4ff24', '#6C9CF5', '#DDE6FF'];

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

// Refined glass tooltip for rebased performance chart
function RebasedChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    return (
      <div className="glass-3 border border-white/[0.1] px-3.5 py-2.5 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.7)] text-xs space-y-1.5 min-w-[180px]">
        <p className="text-[#A3ADC2] font-mono text-[10px] uppercase tracking-wider pb-1 border-b border-white/[0.06]">
          {label}
        </p>
        {payload.map((entry) => {
          const val = Number(entry.value);
          const diff = Math.round((val - 100) * 100) / 100;
          const diffSign = diff >= 0 ? '+' : '';
          return (
            <div key={entry.name} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color }}
                />
                <span className="font-mono text-xs font-semibold text-[#F2F5FB]">{entry.name}</span>
              </div>
              <div className="flex items-baseline gap-1.5 shrink-0 font-mono text-xs">
                <span className="text-[#F2F5FB] font-medium">{val.toFixed(2)}</span>
                <span
                  className={`text-[11px] font-medium ${
                    diff >= 0 ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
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
  const { version: marketVersion } = useMarketData();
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
    return Array.from(new Set(list)).slice(0, 3);
  }, [rawSymbolsParam]);

  // Handle ?add=SYMBOL or initial load from localStorage
  useEffect(() => {
    if (addParam) {
      const upperAdd = addParam.trim().toUpperCase();
      const isValid = STOCKS.some((s) => s.symbol === upperAdd);

      let baseList = [...selectedSymbols];
      if (baseList.length === 0) {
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

  // Array of full stock objects (re-cloned on live market refresh so charts & insights stay fresh)
  const selectedStocks = useMemo(() => {
    void marketVersion;
    return selectedSymbols
      .map((sym) => {
        const found = STOCKS.find((s) => s.symbol === sym);
        return found
          ? {
              ...found,
              history: Array.isArray(found.history) ? [...found.history] : [],
              sparkline: Array.isArray(found.sparkline) ? [...found.sparkline] : [],
            }
          : null;
      })
      .filter(Boolean);
  }, [selectedSymbols, marketVersion]);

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
            <div className="flex flex-col items-center gap-1 w-24 mx-auto">
              <div className="w-full bg-white/[0.08] h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#3C7BEA] h-full rounded-full transition-all"
                  style={{ width: `${pos}%` }}
                />
              </div>
              <span className="text-[10px] text-[#A3ADC2] font-mono">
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

          return (
            <div className="flex items-center justify-center gap-1.5">
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                  isPos
                    ? 'bg-[#d4ff24]/15 text-[#d4ff24]'
                    : isNeg
                    ? 'bg-[#FF5C70]/15 text-[#FF5C70]'
                    : 'bg-white/[0.06] text-[#A3ADC2]'
                }`}
              >
                {label}
              </span>
              <span className="font-mono text-xs text-[#F2F5FB]">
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
          <span className="text-xs text-[#A3ADC2]">
            {s.sector}
          </span>
        ),
        hasBest: false,
      },
    ];
  }, [selectedStocks, sentimentMap]);

  const hasEnoughStocks = selectedStocks.length >= 2;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* 1. HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB]">
              Compare Investments
            </h1>
            <DataTag
              type={isUsingMarketSnapshot ? 'snapshot' : 'sample'}
              label={isUsingMarketSnapshot ? 'Market snapshot' : 'Simulated data'}
            />
          </div>
          <p className="text-xs text-[#A3ADC2]">
            Side-by-side relative return benchmarking, valuation multiples, and volatility analysis (up to 3 stocks)
          </p>
        </div>

        {/* Quick Example Presets */}
        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <span className="text-xs text-[#A3ADC2] hidden lg:inline font-mono">Presets:</span>
          {PRESET_EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              onClick={() => handleLoadExample(ex.symbols)}
              className="px-3 py-1 rounded-lg text-xs glass-1 hover:border-[#3C7BEA]/45 text-[#6C9CF5] font-mono transition-all"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. SELECTOR & ACTIVE SELECTION BAR */}
      <Card hoverable={false} className="p-4 space-y-3">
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
                className="w-full px-3.5 py-2 rounded-xl text-xs glass-1 border border-white/[0.08] text-[#F2F5FB] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="" className="bg-[#080B12] text-[#A3ADC2]">
                  {selectedSymbols.length >= 3
                    ? 'Maximum 3 equities selected'
                    : '+ Add a stock to compare...'}
                </option>
                {availableToAdd.map((s) => (
                  <option key={s.symbol} value={s.symbol} className="bg-[#080B12] text-[#F2F5FB]">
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
                className="shrink-0 text-[#A3ADC2] hover:text-[#FF5C70]"
              >
                Clear all
              </Button>
            )}
          </div>

          <div className="text-xs text-[#A3ADC2] self-end md:self-auto font-mono">
            Selected: <strong className="text-[#F2F5FB] font-medium">{selectedSymbols.length}</strong> / 3
          </div>
        </div>

        {/* Selected Stock Chips Row */}
        {selectedSymbols.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-white/[0.06]">
            {selectedStocks.map((stock, idx) => (
              <div
                key={stock.symbol}
                className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-xl glass-2 text-xs text-[#F2F5FB]"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: STOCK_COLORS[idx % STOCK_COLORS.length] }}
                />
                <span className="font-mono text-xs font-semibold text-[#F2F5FB]">
                  {stock.symbol}
                </span>
                <span className="text-[11px] text-[#A3ADC2] hidden sm:inline">
                  {stock.name}
                </span>
                <button
                  onClick={() => handleRemoveStock(stock.symbol)}
                  className="p-1 rounded-md text-[#A3ADC2] hover:text-[#FF5C70] hover:bg-white/[0.05] transition-colors ml-1"
                  aria-label={`Remove ${stock.symbol}`}
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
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
          featureTag="Comparison Matrix"
          title={
            selectedSymbols.length === 1
              ? `Select 1 more stock (${selectedSymbols[0]} chosen)`
              : 'Select at least 2 stocks to compare'
          }
          description={
            selectedSymbols.length === 1
              ? 'Add another equity from the selector or load a curated industry preset below to generate normalized performance trajectories and valuation matrices.'
              : 'Add 2 or 3 large-cap NSE equities to analyze normalized relative price trajectories, P/E multiples, volatility, and 52-week channels.'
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
          {/* 4. HEADER CARDS ROW */}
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
                  className="p-5 flex flex-col justify-between relative"
                >
                  <div>
                    {/* Top Color Line & Remove Button */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <span className="font-mono text-lg font-bold text-[#F2F5FB]">
                          {stock.symbol}
                        </span>
                        <span className="text-[11px] text-[#A3ADC2]">
                          {stock.sector}
                        </span>
                      </div>

                      <button
                        onClick={() => handleRemoveStock(stock.symbol)}
                        className="p-1 rounded-lg text-[#A3ADC2] hover:text-[#FF5C70] hover:bg-white/[0.05] transition-colors"
                        title={`Remove ${stock.symbol}`}
                        aria-label={`Remove ${stock.symbol}`}
                      >
                        <X className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>

                    <p className="text-xs text-[#A3ADC2] truncate mb-3">
                      {stock.name}
                    </p>

                    {/* Price and Day Change */}
                    <div className="flex items-baseline justify-between mb-4">
                      <span className="font-mono text-2xl font-normal text-[#F2F5FB] tabular-nums">
                        {formatINR(stock.price, true)}
                      </span>

                      <span
                        className={`text-xs font-mono font-medium flex items-center gap-0.5 ${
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

                    {/* Sparkline */}
                    <div className="py-2 flex items-center justify-between border-t border-white/[0.06]">
                      <span className="text-[10px] text-[#6B7690] font-mono">90D Trend</span>
                      <Sparkline
                        data={stock.sparkline}
                        isPositive={isPos}
                        width={90}
                        height={20}
                      />
                    </div>
                  </div>

                  {/* Quick Card Actions */}
                  <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                    <Button
                      to={`/discover/${stock.symbol}`}
                      variant="outline"
                      size="sm"
                      icon={ExternalLink}
                      className="flex-1 text-xs"
                    >
                      Details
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
          <Card hoverable={false} className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h2 className="font-serif text-xl text-[#F2F5FB]">
                    Relative Performance (Rebased to 100)
                  </h2>
                  <DataTag type="snapshot" label="Rebased baseline = 100" />
                </div>
                <p className="text-xs text-[#A3ADC2]">
                  Normalized relative price trajectory starting at 100 for direct return comparability
                </p>
              </div>

              {/* Range Segmented Buttons 1W / 1M / 3M */}
              <div className="flex items-center p-1 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs">
                {['1W', '1M', '3M'].map((btn) => (
                  <button
                    key={btn}
                    onClick={() => setRange(btn)}
                    className={`px-3 py-1.5 rounded-lg font-mono text-xs font-medium transition-all ${
                      range === btn
                        ? 'bg-[#1558c9]/22 text-[#F2F5FB] border border-[#3C7BEA]/35 shadow-sm'
                        : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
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
                    stroke="rgba(255, 255, 255, 0.04)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#6B7690', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    dy={6}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#6B7690', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    tickFormatter={(val) => `${Math.round(val)}`}
                    domain={['dataMin - 1', 'dataMax + 1']}
                  />
                  <Tooltip content={<RebasedChartTooltip />} />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    wrapperStyle={{ paddingBottom: '12px', fontSize: '12px', fontFamily: 'JetBrains Mono' }}
                  />

                  {selectedStocks.map((stock, idx) => (
                    <Line
                      key={stock.symbol}
                      type="monotone"
                      dataKey={stock.symbol}
                      name={stock.symbol}
                      stroke={STOCK_COLORS[idx % STOCK_COLORS.length]}
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* 6. COMPARISON TABLE */}
          <Card hoverable={false} className="p-0 overflow-hidden">
            <div className="p-5 pb-3 border-b border-white/[0.06] flex items-center justify-between">
              <div>
                <h2 className="font-serif text-lg text-[#F2F5FB]">
                  Fundamental &amp; Market Multiples Matrix
                </h2>
                <p className="text-xs text-[#A3ADC2] mt-0.5">
                  Side-by-side screening with automated relative best value highlights
                </p>
              </div>
              <DataTag type="snapshot" label="Side-by-side snapshot" />
            </div>

            <div className="overflow-x-auto w-full">
              <table className="w-full text-left text-xs whitespace-nowrap min-w-[620px]">
                <thead className="bg-[#080B12]/90 border-b border-white/[0.06] text-[#A3ADC2] uppercase text-[10px] font-mono tracking-wider">
                  <tr>
                    <th className="py-3 px-4 w-44 sticky left-0 bg-[#080B12] z-10 border-r border-white/[0.06]">
                      Metric
                    </th>
                    {selectedStocks.map((stock, idx) => (
                      <th
                        key={stock.symbol}
                        className="py-3 px-4 text-center font-mono text-xs font-semibold text-[#F2F5FB]"
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: STOCK_COLORS[idx % STOCK_COLORS.length] }}
                          />
                          <span>{stock.symbol}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/[0.04]">
                  {tableRows.map((row) => {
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
                        className="hover:bg-[#1558c9]/[0.06] transition-colors"
                      >
                        {/* Sticky Metric Name Column */}
                        <td className="py-3 px-4 font-medium text-[#A3ADC2] sticky left-0 bg-[#080B12] z-10 border-r border-white/[0.06]">
                          {row.label}
                        </td>

                        {/* Stock Values */}
                        {selectedStocks.map((stock) => {
                          const isBest =
                            row.hasBest && bestStockSymbol === stock.symbol;

                          return (
                            <td
                              key={stock.symbol}
                              className={`py-3 px-4 text-center font-mono text-xs transition-colors ${
                                isBest
                                  ? 'bg-[#d4ff24]/[0.06] text-[#F2F5FB]'
                                  : 'text-[#F2F5FB]'
                              }`}
                            >
                              <div className="inline-flex items-center justify-center gap-1.5">
                                {row.customRender ? (
                                  row.customRender(stock)
                                ) : (
                                  <span>{row.format(stock)}</span>
                                )}
                                {isBest && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] bg-[#d4ff24]/12 text-[#d4ff24] font-mono font-semibold uppercase tracking-wider border border-[#d4ff24]/25">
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
            <div className="p-3.5 bg-white/[0.02] border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#A3ADC2] flex-wrap gap-2">
              <span className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#F5B84B] shrink-0" strokeWidth={1.5} />
                <span>
                  Highlights indicate numerical extremities, not buy/sell recommendations. A lower P/E ratio is not always superior. News sentiment is deterministic lexicon scoring.
                </span>
              </span>
              <span className="text-[#6B7690] font-mono">
                Deterministic calculation
              </span>
            </div>
          </Card>

          {/* 7. COMPARISON SUMMARY CARD */}
          <Card
            hoverable={false}
            className="p-6 space-y-4 border-l-2 border-l-[#3C7BEA]"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#1558c9]/18 border border-[#3C7BEA]/30 flex items-center justify-center text-[#6C9CF5]">
                  <Sparkles className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <h2 className="font-serif text-lg text-[#F2F5FB]">
                    Comparative Intelligence Summary
                  </h2>
                  <p className="text-xs text-[#A3ADC2]">
                    Deterministic synthesis across {selectedSymbols.join(' vs ')}
                  </p>
                </div>
              </div>

              <DataTag type="rule-based" label={compareInsights.label || 'Rule-based synthesis'} />
            </div>

            {/* Plain-English Bullets */}
            <div className="space-y-3">
              {compareInsights.bullets.map((point, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 text-xs sm:text-sm text-[#F2F5FB]"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3C7BEA] mt-2 shrink-0" />
                  <p className="leading-relaxed font-normal">{point}</p>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#A3ADC2]">
              <span>Rule-based quantitative model · Snapshot-derived metrics</span>
              <span className="text-[#6B7690] font-mono">Session snapshot</span>
            </div>
          </Card>

          {/* Footer Disclaimer */}
          <div className="p-3.5 rounded-xl glass-1 border border-white/[0.06] text-center text-xs text-[#A3ADC2] mt-4">
            Market data: delayed snapshot · News and finfluencers: sample data · Educational decision support · Not financial advice
          </div>
        </>
      )}
    </div>
  );
}

export default Compare;
