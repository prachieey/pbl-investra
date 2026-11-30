import React, { useState, useMemo, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowDownRight,
  Star,
  TrendingUp,
  GitCompareArrows,
  ShieldAlert,
  Layers,
  Zap,
  Info,
  BrainCircuit,
  ExternalLink,
  Users,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import { STOCKS } from '../data/stocks.js';
import { NEWS_HEADLINES } from '../data/news.js';
import { analyzeAll, summarizeBySymbol } from '../lib/sentiment.js';
import { getEvaluatedCallsBySymbol } from '../lib/callStore.js';
import { getProfileDisplayName } from '../lib/profileStore.js';
import { formatINR, formatPercent } from '../lib/format.js';
import {
  calculatePeriodChange,
  get52WeekPosition,
  parseMarketCapWeight,
} from '../lib/stockUtils.js';
import { generateQuickTake } from '../lib/quickTake.js';
import { useWatchlist } from '../hooks/useWatchlist.js';
import { usePortfolio } from '../hooks/usePortfolio.js';

import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import SnapshotBadge from '../components/ui/SnapshotBadge.jsx';
import DemoBadge from '../components/ui/DemoBadge.jsx';
import StatTile from '../components/ui/StatTile.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

// Custom dark Recharts tooltip
function StockChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const val = payload[0].value;
    return (
      <div className="bg-[#0C1A15]/95 backdrop-blur-md border border-emerald-500/30 p-3 rounded-xl shadow-investra-card text-xs">
        <p className="text-slate-400 font-medium mb-1">{label}</p>
        <p className="font-heading text-sm font-bold text-emerald-300 tabular-nums">
          {formatINR(val, true)}
        </p>
        <p className="text-[10px] text-slate-500 mt-0.5">Simulated closing price</p>
      </div>
    );
  }
  return null;
}

export function StockDetail() {
  const { symbol } = useParams();
  const { isStarred, toggle } = useWatchlist();
  const { metrics } = usePortfolio();
  const [range, setRange] = useState('1M'); // '1W' | '1M' | '3M'

  // Lookup stock case-insensitively
  const stock = useMemo(() => {
    if (!symbol) return null;
    return STOCKS.find((s) => s.symbol.toUpperCase() === symbol.toUpperCase()) || null;
  }, [symbol]);

  // Check if current user owns this stock
  const userHolding = useMemo(() => {
    if (!stock || !metrics?.holdings) return null;
    return (
      metrics.holdings.find(
        (h) => h.symbol.toUpperCase() === stock.symbol.toUpperCase()
      ) || null
    );
  }, [stock, metrics.holdings]);

  // Derive slice for selected range: 1W (7 points), 1M (30 points), 3M (90 points)
  const chartData = useMemo(() => {
    if (!stock) return [];
    const full = stock.history || [];
    switch (range) {
      case '1W':
        return full.slice(-7);
      case '1M':
        return full.slice(-30);
      case '3M':
      default:
        return full;
    }
  }, [stock, range]);

  // Period change metrics for the selected chart range
  const periodMetrics = useMemo(() => {
    return calculatePeriodChange(chartData);
  }, [chartData]);

  // Day high/low from real session snapshot or fallback
  const dayHigh = stock?.dayHigh ?? stock?.price ?? 0;
  const dayLow = stock?.dayLow ?? stock?.price ?? 0;

  const asOfDate = useMemo(() => {
    if (!stock?.history || stock.history.length === 0) return 'latest session';
    return stock.history[stock.history.length - 1].date;
  }, [stock]);

  // 52W range progress
  const pos52 = stock ? get52WeekPosition(stock.price, stock.low52, stock.high52) : 50;

  // Quick take bullets
  const quickTake = useMemo(() => {
    if (!stock) return { bullets: [], label: '' };
    return generateQuickTake(stock);
  }, [stock]);

  // 3 peer stocks (same sector first, then closest by market cap)
  const peers = useMemo(() => {
    if (!stock) return [];
    const sameSector = STOCKS.filter(
      (s) => s.symbol !== stock.symbol && s.sector === stock.sector
    );

    if (sameSector.length >= 3) {
      return sameSector.slice(0, 3);
    }

    const currentWeight = parseMarketCapWeight(stock.marketCapLabel);
    const others = STOCKS.filter(
      (s) => s.symbol !== stock.symbol && s.sector !== stock.sector
    ).sort((a, b) => {
      const diffA = Math.abs(parseMarketCapWeight(a.marketCapLabel) - currentWeight);
      const diffB = Math.abs(parseMarketCapWeight(b.marketCapLabel) - currentWeight);
      return diffA - diffB;
    });

    return [...sameSector, ...others].slice(0, 3);
  }, [stock]);

  // Sample news headlines & rule-based sentiment for this stock
  const stockSentimentSummary = useMemo(() => {
    if (!stock) return null;
    const all = analyzeAll(NEWS_HEADLINES);
    const summary = summarizeBySymbol(all).find(
      (s) => s.symbol.toUpperCase() === stock.symbol.toUpperCase()
    );
    if (!summary || summary.count === 0) return null;
    return {
      count: summary.count,
      pos: summary.positiveCount,
      neu: summary.neutralCount,
      neg: summary.negativeCount,
      avgScore: summary.averageScore,
      label: summary.overallLabel,
      recent: summary.recentHeadlines,
    };
  }, [stock]);

  // Tracked real user-entered calls for this stock (up to 3)
  const [callsVersion, setCallsVersion] = useState(0);
  useEffect(() => {
    const handleUpdate = () => setCallsVersion((v) => (v + 1) % 10000);
    window.addEventListener('investra_calls_updated', handleUpdate);
    return () => window.removeEventListener('investra_calls_updated', handleUpdate);
  }, []);

  const trackedCalls = useMemo(() => {
    if (!stock || callsVersion < 0) return [];
    return getEvaluatedCallsBySymbol(stock.symbol).slice(0, 3);
  }, [stock, callsVersion]);

  // Handle Unknown Symbol State AFTER all hooks
  if (!stock) {
    return (
      <div className="space-y-6">
        <EmptyState
          icon={ShieldAlert}
          title={`Stock "${symbol || 'Unknown'}" not found`}
          description="The requested equity is not part of our 16 curated NSE large-cap demo universe. Return to the discovery screener to explore covered symbols."
          featureTag="NSE Demo Universe"
          actionTo="/discover"
          actionText="Return to Screener"
        />
      </div>
    );
  }

  const starred = isStarred(stock.symbol);
  const isPosDay = stock.change >= 0;
  const chartColor = periodMetrics.isPositive ? '#10B981' : '#F87171';
  const gradientId = `stockGradient-${stock.symbol}-${range}`;

  return (
    <div className="space-y-6">
      {/* 1. TOP NAVIGATION & HEADER */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Link
            to="/discover"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors py-1 px-2.5 rounded-lg bg-[#0E0F14] border border-white/10"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Screener</span>
          </Link>

          <div className="flex items-center gap-2">
            <SnapshotBadge isFallback={stock.isFallback} />
            <button
              onClick={() => toggle(stock.symbol)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                starred
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/35 shadow-[0_0_12px_rgba(245,158,11,0.25)]'
                  : 'bg-[#0E0F14] text-slate-400 hover:text-white border-white/10'
              }`}
              title={starred ? 'Starred in Watchlist' : 'Add to Watchlist'}
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  starred ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                }`}
              />
              <span>{starred ? 'Starred' : 'Add Star'}</span>
            </button>
          </div>
        </div>

        {/* Company & Price Hero Card */}
        <Card
          hoverable={false}
          className="relative overflow-hidden bg-gradient-to-br from-[#122620] via-[#0D1F19] to-[#081511] border-emerald-500/25 p-6 md:p-8"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div>
              <div className="flex items-center gap-2.5 mb-2 flex-wrap">
                <span className="font-heading font-black text-2xl sm:text-3xl text-slate-100 tracking-wide">
                  {stock.symbol}
                </span>
                <Badge variant="slate" size="md">
                  {stock.sector}
                </Badge>
                <Badge variant="default" size="sm">
                  NSE Listed
                </Badge>
              </div>

              <h2 className="text-sm sm:text-base text-slate-300 font-medium mb-3">
                {stock.name}
              </h2>

              {/* Price and Day Change */}
              <div className="flex items-baseline gap-3 flex-wrap">
                <span className="text-3xl sm:text-4xl lg:text-5xl font-black font-heading text-slate-100 tabular-nums">
                  {formatINR(stock.price, true)}
                </span>

                <div
                  className={`flex items-center gap-1 px-3 py-1 rounded-xl text-xs sm:text-sm font-semibold ${
                    isPosDay
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-red-500/15 text-red-300 border border-red-500/30'
                  }`}
                >
                  {isPosDay ? (
                    <ArrowUpRight className="w-4 h-4" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4" />
                  )}
                  <span>
                    {stock.change > 0 ? `+${stock.change.toFixed(2)}` : stock.change.toFixed(2)} (
                    {formatPercent(stock.changePercent)})
                  </span>
                  <span className="text-slate-400 font-normal ml-0.5">Today</span>
                </div>
              </div>
            </div>

            {/* Action Buttons & Holding Status */}
            <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
              {userHolding && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs">
                  <span className="text-slate-300">
                    You own <strong className="text-emerald-300 font-bold">{userHolding.qty}</strong> shares
                  </span>
                  <span className="text-slate-600">•</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      userHolding.unrealizedPnl >= 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    P&L: {userHolding.unrealizedPnl >= 0 ? `+${formatINR(userHolding.unrealizedPnl)}` : formatINR(userHolding.unrealizedPnl)} ({formatPercent(userHolding.unrealizedPnlPercent)})
                  </span>
                </div>
              )}

              <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                <Button
                  to={`/trading?symbol=${stock.symbol}`}
                  variant="primary"
                  size="md"
                  icon={TrendingUp}
                >
                  Trade this stock
                </Button>

                <Button
                  to={`/compare?add=${stock.symbol}`}
                  variant="secondary"
                  size="md"
                  icon={GitCompareArrows}
                >
                  Add to compare
                </Button>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* 2. PRICE CHART SECTION */}
      <Card hoverable={false} className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-base font-bold font-heading text-slate-100">
                {stock.isFallback ? 'Historical Price Performance (simulated fallback)' : 'Historical Price Performance'}
              </h3>
              <SnapshotBadge isFallback={stock.isFallback} />
            </div>

            <div className="flex items-center gap-2 text-xs flex-wrap">
              <span className="text-slate-400">Daily closes, as of {asOfDate}</span>
              <span className="text-slate-600">•</span>
              <span className="text-slate-400">Period Return:</span>
              <span
                className={`font-semibold tabular-nums ${
                  periodMetrics.isPositive ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {periodMetrics.change > 0
                  ? `+${periodMetrics.change.toFixed(2)}`
                  : periodMetrics.change.toFixed(2)}{' '}
                ({formatPercent(periodMetrics.changePercent)})
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-400">Range: {range}</span>
            </div>
          </div>

          {/* Range Buttons: 1W / 1M / 3M */}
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

        {/* Recharts Area Chart */}
        <div className="w-full h-72 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -5, bottom: 0 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={chartColor} stopOpacity={0.4} />
                  <stop offset="95%" stopColor={chartColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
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
                tickFormatter={(val) => `₹${Math.round(val)}`}
                domain={['auto', 'auto']}
              />
              <Tooltip content={<StockChartTooltip />} />
              <Area
                type="monotone"
                dataKey="price"
                stroke={chartColor}
                strokeWidth={2.5}
                fillOpacity={1}
                fill={`url(#${gradientId})`}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* 3. KEY STATS & 52-WEEK RANGE BAR */}
      <Card hoverable={false} className="p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold font-heading text-slate-100">
              Key Fundamental & Market Metrics
            </h3>
            <SnapshotBadge isFallback={stock.isFallback} />
          </div>
        </div>

        {/* Stat Tiles Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatTile
            label="Open Price"
            value={formatINR(stock.previousClose, true)}
            subtext="Prev session close"
          />
          <StatTile
            label="Previous Close"
            value={formatINR(stock.previousClose, true)}
            subtext="Baseline reference"
          />
          <StatTile
            label="Day Range"
            value={
              dayLow && dayHigh
                ? `₹${Math.round(dayLow)} - ₹${Math.round(dayHigh)}`
                : 'N/A'
            }
            subtext={stock.isFallback ? 'Simulated intraday' : 'Session range'}
          />
          <StatTile
            label="52-Week Range"
            value={
              stock.low52 && stock.high52
                ? `₹${Math.round(stock.low52)} - ₹${Math.round(stock.high52)}`
                : 'N/A'
            }
            subtext="Annual extremes"
          />
          <StatTile
            label="P/E Ratio"
            value={
              stock.pe !== null && stock.pe !== undefined
                ? `${stock.pe}x`
                : 'N/A'
            }
            subtext={`${stock.sector} sector`}
          />
          <StatTile
            label="Market Capitalization"
            value={stock.marketCapLabel || 'N/A'}
            subtext="Large-Cap Tier"
          />
        </div>

        {/* 52-Week Range Bar */}
        <div className="p-4 rounded-xl bg-[#081511] border border-emerald-500/15 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>52W Position: {pos52}% of range</span>
            <span className="text-emerald-400 font-medium">
              Current: {formatINR(stock.price, true)}
            </span>
          </div>

          <div className="w-full bg-slate-900 h-2.5 rounded-full overflow-hidden relative">
            <div
              className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500"
              style={{ width: `${pos52}%` }}
            />
          </div>

          <div className="flex justify-between text-xs text-slate-400 font-mono">
            <span>52W Low: {formatINR(stock.low52, true)}</span>
            <span>52W High: {formatINR(stock.high52, true)}</span>
          </div>
        </div>
      </Card>

      {/* 4. QUICK TAKE (RULE-BASED INSIGHT) & PEERS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Quick Take Card (2 Cols) */}
        <Card
          hoverable={false}
          className="lg:col-span-2 p-5 sm:p-6 bg-gradient-to-br from-[#102922] via-[#0E201B] to-[#0A1713] border-emerald-500/30 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-heading text-slate-100">
                    Investra Intelligence Quick Take
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Deterministic quantitative synthesis of {stock.symbol}
                  </span>
                </div>
              </div>

              <DemoBadge text="Rule-based demo insight" variant="amber" />
            </div>

            {/* Bullets List */}
            <div className="space-y-2.5 mt-4">
              {quickTake.bullets.map((point, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-2 shrink-0 shadow-[0_0_6px_#10B981]" />
                  <p className="leading-relaxed">{point}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-emerald-500/15 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1">
              <Info className="w-3 h-3 text-sky-400" />
              {quickTake.label}
            </span>
            <span className="text-slate-500">Updated: Simulated IST Session</span>
          </div>
        </Card>

        {/* Right: Peers Card (1 Col) */}
        <Card hoverable={false} className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <h3 className="text-base font-bold font-heading text-slate-100 flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                Sector Peers
              </h3>
              <SnapshotBadge isFallback={stock.isFallback} />
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Comparative blue-chip equities in {stock.sector}
            </p>

            <div className="space-y-3">
              {peers.map((peer) => {
                const isPeerPos = peer.change >= 0;
                return (
                  <Link
                    key={peer.symbol}
                    to={`/discover/${peer.symbol}`}
                    className="block p-3 rounded-xl bg-[#091511] hover:bg-emerald-500/10 border border-emerald-500/15 hover:border-emerald-500/35 transition-all group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-heading font-bold text-sm text-slate-100 group-hover:text-emerald-300 transition-colors">
                          {peer.symbol}
                        </span>
                        <Badge variant="slate" size="sm">
                          {peer.sector}
                        </Badge>
                      </div>

                      <span
                        className={`text-xs font-semibold tabular-nums flex items-center gap-0.5 ${
                          isPeerPos ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {isPeerPos ? (
                          <ArrowUpRight className="w-3 h-3" />
                        ) : (
                          <ArrowDownRight className="w-3 h-3" />
                        )}
                        {formatPercent(peer.changePercent)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="font-heading text-xs font-semibold text-slate-300 tabular-nums">
                        {formatINR(peer.price, true)}
                      </span>
                      <Sparkline
                        data={peer.sparkline}
                        isPositive={isPeerPos}
                        width={65}
                        height={20}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-emerald-500/10 text-center">
            <Link
              to={`/discover?sector=${encodeURIComponent(stock.sector)}`}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium transition-colors"
            >
              View all {stock.sector} equities →
            </Link>
          </div>
        </Card>
      </div>

      {/* 5. NEWS SENTIMENT (SAMPLE) CARD */}
      <Card hoverable={false} className="p-5 sm:p-6 border-emerald-500/25 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-500/15">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
              <BrainCircuit className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold font-heading text-slate-100">
                News Sentiment (sample)
              </h3>
              <p className="text-xs text-slate-400">
                Rule-based keyword sentiment across fictional sample headlines
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <DemoBadge text="Rule-based demo insight" variant="amber" />
            <Link
              to={`/insights?symbol=${stock.symbol}`}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors ml-1"
            >
              <span>View all in Insights</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {!stockSentimentSummary ? (
          <div className="py-6 text-center text-xs text-slate-500 italic">
            No sample news headlines available for {stock.symbol} in this demo dataset.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Top Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#081511] border border-emerald-500/15">
              <div className="flex items-center gap-2.5">
                <span className="text-xs text-slate-400">Overall Polarity:</span>
                <Badge
                  variant={
                    stockSentimentSummary.label === 'Positive'
                      ? 'emerald'
                      : stockSentimentSummary.label === 'Negative'
                      ? 'red'
                      : 'slate'
                  }
                  size="sm"
                >
                  {stockSentimentSummary.label}
                </Badge>
                <span className="font-mono text-xs font-bold text-slate-200">
                  {stockSentimentSummary.avgScore > 0 ? `+${stockSentimentSummary.avgScore.toFixed(2)}` : stockSentimentSummary.avgScore.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                <span className="text-emerald-400 font-semibold">{stockSentimentSummary.pos} Positive</span>
                <span>•</span>
                <span className="text-slate-300 font-semibold">{stockSentimentSummary.neu} Neutral</span>
                <span>•</span>
                <span className="text-red-400 font-semibold">{stockSentimentSummary.neg} Negative</span>
              </div>
            </div>

            {/* Recent Headlines List */}
            <div className="space-y-2.5">
              {stockSentimentSummary.recent.map((h) => {
                const isPos = h.sentiment.label === 'Positive';
                const isNeg = h.sentiment.label === 'Negative';
                const badgeVariant = isPos ? 'emerald' : isNeg ? 'red' : 'slate';

                return (
                  <div
                    key={h.id}
                    className="p-3 rounded-xl bg-[#091511] border border-emerald-500/15 hover:border-emerald-500/30 transition-all space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Badge variant="slate" size="sm">
                          {h.topic}
                        </Badge>
                        <Badge variant={badgeVariant} size="sm">
                          {h.sentiment.label} ({h.sentiment.score > 0 ? `+${h.sentiment.score.toFixed(2)}` : h.sentiment.score.toFixed(2)})
                        </Badge>
                      </div>
                      <span className="text-[11px] text-slate-400 font-medium">
                        {h.source}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-200 font-medium">
                      {h.headline}
                    </p>

                    {h.sentiment.matchedTerms.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="text-[10px] text-slate-500">Keywords:</span>
                        {h.sentiment.matchedTerms.map((t, idx) => (
                          <span
                            key={idx}
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                              t.negated
                                ? 'bg-amber-500/15 text-sky-300 border border-sky-500/25 line-through'
                                : t.polarity > 0
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/20'
                                : 'bg-red-500/15 text-red-300 border border-red-500/20'
                            }`}
                          >
                            {t.negated ? `NOT(${t.term})` : t.term}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* 6. TRACKED USER-ENTERED CALLS (Hides automatically if none) */}
      {trackedCalls.length > 0 && (
        <Card hoverable={false} className="p-5 sm:p-6 border-white/10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-[#00F2FE]">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold font-heading text-slate-100">
                  Tracked Public Calls ({trackedCalls.length})
                </h3>
                <p className="text-xs text-slate-400">
                  User-entered from public sources • unverified by this app
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-white/[0.06] text-slate-300 border border-white/10">
                User-entered
              </span>
              <Link
                to="/finfluencers?tab=tracker"
                className="text-xs font-semibold text-[#00F2FE] hover:text-white flex items-center gap-1 transition-colors ml-1"
              >
                <span>Call Tracker</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {trackedCalls.map((call) => (
              <div
                key={call.id}
                className="p-3.5 rounded-xl bg-[#0E0F14] border border-white/10 flex flex-col justify-between space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      to={`/finfluencers/profile/${call.profileId}`}
                      className="text-xs font-bold text-slate-200 hover:text-[#00F2FE] hover:underline flex items-center gap-1"
                    >
                      {call.profile ? getProfileDisplayName(call.profile) : (call.profileId || 'Creator')}
                      <ExternalLink className="w-3 h-3 text-slate-500" />
                    </Link>
                    <span className="text-[10px] text-slate-400 font-mono block">
                      {call.profile?.platform || 'Public source'}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider ${
                      call.action === 'BUY'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {call.action}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-emerald-500/10">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Entry &rarr; Exit/Target</span>
                    <span className="font-mono text-slate-300">
                      {formatINR(call.entryPrice)} &rarr; {call.evaluation?.exitPrice ? formatINR(call.evaluation.exitPrice) : formatINR(call.targetPrice)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500 block text-[10px]">Outcome & Return</span>
                    <strong
                      className={`font-mono ${
                        typeof call.evaluation?.returnPercent === 'number'
                          ? call.evaluation.returnPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {typeof call.evaluation?.returnPercent === 'number'
                        ? formatPercent(call.evaluation.returnPercent)
                        : 'N/A'}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-emerald-500/10">
                  <span>Date: {call.callDate}</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                    {call.evaluation?.status || 'Open'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 7. FOOTER DISCLAIMER */}
      <div className="p-3.5 rounded-xl bg-[#081310] border border-emerald-500/15 text-center text-xs text-slate-400">
        Market data: delayed snapshot • News and finfluencers: sample data • Not financial advice
      </div>
    </div>
  );
}

export default StockDetail;
