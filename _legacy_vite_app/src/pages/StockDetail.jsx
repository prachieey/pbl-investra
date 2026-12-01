/**
 * Stock Detail Page (`src/pages/StockDetail.jsx`) — Route: `/discover/:symbol`
 *
 * Purpose:
 *   Deep-dive analytics page for a single NSE stock (e.g., `/discover/TCS`):
 *   - Interactive Recharts price history chart (1W, 1M, 3M timeframes)
 *   - Key valuation metrics (P/E, Market Cap, 52W High/Low range)
 *   - Rule-based quantitative Quick-Take bullets (`utils/quickTake.js`)
 *   - Related sample news sentiment (`utils/sentiment.js`) & tracked finfluencer calls
 *   - Quick actions to star (Watchlist), Compare, or Paper Trade the stock
 */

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
  Sparkles,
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
import { useMarketData } from '../hooks/useMarketData.js';
import { NEWS_HEADLINES } from '../data/news.js';
import { analyzeAll, summarizeBySymbol } from '../utils/sentiment.js';
import { getEvaluatedCallsBySymbol } from '../stores/callStore.js';
import { getProfileDisplayName } from '../stores/profileStore.js';
import { formatINR, formatPercent } from '../utils/format.js';
import {
  calculatePeriodChange,
  get52WeekPosition,
  parseMarketCapWeight,
} from '../utils/stockUtils.js';
import { generateQuickTake } from '../utils/quickTake.js';
import { useWatchlist } from '../hooks/useWatchlist.js';
import { usePortfolio } from '../hooks/usePortfolio.js';
import { useAuth } from '../hooks/useAuth.js';

import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { DataTag } from '../components/ui/DataTag.jsx';
import StatTile from '../components/ui/StatTile.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

// Refined Glass Recharts tooltip
function StockChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const val = payload[0].value;
    return (
      <div className="glass-3 border border-white/[0.1] px-3.5 py-2.5 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.7)] text-xs">
        <p className="text-[#A3ADC2] text-[10px] uppercase font-mono tracking-wider mb-1">{label}</p>
        <p className="font-mono text-sm font-semibold text-[#F2F5FB] tabular-nums">
          {formatINR(val, true)}
        </p>
        <p className="text-[10px] text-[#6B7690] mt-0.5 font-mono">Daily close</p>
      </div>
    );
  }
  return null;
}

export function StockDetail() {
  const { version: marketVersion } = useMarketData();
  const { symbol } = useParams();
  const { isStarred, toggle } = useWatchlist();
  const { metrics } = usePortfolio();
  const { hasAccess, openLoginPrompt } = useAuth();
  const [range, setRange] = useState('1M'); // '1W' | '1M' | '3M'

  // Lookup stock case-insensitively and clone on live market updates so downstream memos recompute
  const stock = useMemo(() => {
    void marketVersion;
    if (!symbol) return null;
    const found = STOCKS.find((s) => s.symbol.toUpperCase() === symbol.toUpperCase());
    if (!found) return null;
    return {
      ...found,
      history: Array.isArray(found.history) ? [...found.history] : [],
      sparkline: Array.isArray(found.sparkline) ? [...found.sparkline] : [],
    };
  }, [symbol, marketVersion]);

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
          description="The requested equity is not part of our 16 curated NSE large-cap universe. Return to the discovery screener to explore covered symbols."
          featureTag="NSE Universe"
          actionTo="/discover"
          actionText="Return to Screener"
        />
      </div>
    );
  }

  const starred = isStarred(stock.symbol);
  const isPosDay = stock.change >= 0;
  const chartColor = periodMetrics.isPositive ? '#3C7BEA' : '#FF5C70';
  const gradientId = `stockGradient-${stock.symbol}-${range}`;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* 1. TOP NAVIGATION & HERO */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Link
            to="/discover"
            className="inline-flex items-center gap-1.5 text-xs text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors py-1.5 px-3 rounded-xl glass-1 border border-white/[0.06]"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Back to Screener</span>
          </Link>

          <div className="flex items-center gap-3">
            <DataTag
              type={stock.isFallback ? 'sample' : 'snapshot'}
              label={stock.isFallback ? 'Simulated fallback' : `Delayed snapshot · ${asOfDate}`}
            />
            <button
              onClick={() => {
                if (!hasAccess) {
                  openLoginPrompt({
                    featureName: 'Personal Watchlist',
                    redirectTo: `/discover/${stock.symbol}`,
                  });
                  return;
                }
                toggle(stock.symbol);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                starred
                  ? 'bg-[#F5B84B]/12 text-[#F5B84B] border-[#F5B84B]/30'
                  : 'glass-1 text-[#A3ADC2] hover:text-[#F2F5FB] border-white/[0.08]'
              }`}
              title={starred ? 'Starred in Watchlist' : 'Add to Watchlist'}
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  starred ? 'fill-[#F5B84B] text-[#F5B84B]' : 'text-[#A3ADC2]'
                }`}
                strokeWidth={1.5}
              />
              <span>{starred ? 'Starred' : 'Add Star'}</span>
            </button>
          </div>
        </div>

        {/* Company & Price Hero Card */}
        <Card
          hoverable={false}
          className="glass-hero relative overflow-hidden p-6 sm:p-8"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div>
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <span className="font-mono text-xs uppercase tracking-widest px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[#F2F5FB]">
                  {stock.symbol}
                </span>
                <span className="text-xs text-[#A3ADC2]">
                  {stock.sector}
                </span>
                <span className="text-xs text-[#6B7690] font-mono">
                  · NSE Large-Cap
                </span>
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl text-[#F2F5FB] mb-4">
                {stock.name}
              </h1>

              {/* Price and Day Change */}
              <div className="flex items-baseline gap-4 flex-wrap">
                <span className="font-mono text-3xl sm:text-4xl lg:text-5xl font-normal text-[#F2F5FB] tabular-nums tracking-tight">
                  {formatINR(stock.price, true)}
                </span>

                <div
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-medium ${
                    isPosDay
                      ? 'bg-[#d4ff24]/10 text-[#d4ff24] border border-[#d4ff24]/20'
                      : 'bg-[#FF5C70]/10 text-[#FF5C70] border border-[#FF5C70]/20'
                  }`}
                >
                  {isPosDay ? (
                    <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  )}
                  <span>
                    {stock.change > 0 ? `+${stock.change.toFixed(2)}` : stock.change.toFixed(2)} (
                    {formatPercent(stock.changePercent)})
                  </span>
                  <span className="text-[#A3ADC2] font-normal ml-0.5">Today</span>
                </div>
              </div>
            </div>

            {/* Action Buttons & Holding Status */}
            <div className="flex flex-col sm:items-end gap-3 shrink-0">
              {userHolding && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl glass-2 border border-[#3C7BEA]/35 text-xs">
                  <span className="text-[#A3ADC2]">
                    You own <strong className="text-[#F2F5FB] font-medium font-mono">{userHolding.qty}</strong> shares
                  </span>
                  <span className="text-[#6B7690]">·</span>
                  <span
                    className={`font-mono font-medium ${
                      userHolding.unrealizedPnl >= 0 ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
                    }`}
                  >
                    P&amp;L: {userHolding.unrealizedPnl >= 0 ? `+${formatINR(userHolding.unrealizedPnl)}` : formatINR(userHolding.unrealizedPnl)} ({formatPercent(userHolding.unrealizedPnlPercent)})
                  </span>
                </div>
              )}

              <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                {hasAccess ? (
                  <Button
                    to={`/trading?symbol=${stock.symbol}`}
                    variant="primary"
                    size="md"
                    icon={TrendingUp}
                  >
                    Trade this stock
                  </Button>
                ) : (
                  <Button
                    onClick={() =>
                      openLoginPrompt({
                        featureName: `Buy / Sell ${stock.symbol}`,
                        redirectTo: `/trading?symbol=${stock.symbol}`,
                      })
                    }
                    variant="primary"
                    size="md"
                    icon={TrendingUp}
                  >
                    Trade this stock
                  </Button>
                )}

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
      <Card hoverable={false} className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h2 className="font-serif text-xl text-[#F2F5FB]">
                Historical Price Performance
              </h2>
            </div>

            <div className="flex items-center gap-2 text-xs flex-wrap text-[#A3ADC2] font-mono">
              <span>Daily closes as of {asOfDate}</span>
              <span className="text-[#6B7690]">·</span>
              <span>Period Return:</span>
              <span
                className={`font-medium ${
                  periodMetrics.isPositive ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
                }`}
              >
                {periodMetrics.change > 0
                  ? `+${periodMetrics.change.toFixed(2)}`
                  : periodMetrics.change.toFixed(2)}{' '}
                ({formatPercent(periodMetrics.changePercent)})
              </span>
              <span className="text-[#6B7690]">·</span>
              <span>Range: {range}</span>
            </div>
          </div>

          {/* Range Segmented Control: 1W / 1M / 3M */}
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

        {/* Recharts Area Chart */}
        <div className="w-full h-72 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -5, bottom: 0 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={chartColor} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={chartColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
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
                tickFormatter={(val) => `₹${Math.round(val)}`}
                domain={['auto', 'auto']}
              />
              <Tooltip content={<StockChartTooltip />} />
              <Area
                type="monotone"
                dataKey="price"
                stroke={chartColor}
                strokeWidth={2}
                fillOpacity={1}
                fill={`url(#${gradientId})`}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* 3. KEY STATS & 52-WEEK RANGE BAR */}
      <Card hoverable={false} className="p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl text-[#F2F5FB]">
            Key Fundamental &amp; Valuation Metrics
          </h2>
          <DataTag type="snapshot" label="Market snapshot" />
        </div>

        {/* Stat Tiles Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatTile
            label="Open Price"
            value={formatINR(stock.open ?? stock.previousClose, true)}
            subtext={stock.isFallback ? 'Simulated open' : 'Session open'}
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
        <div className="p-4 rounded-xl glass-1 border border-white/[0.06] space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#A3ADC2]">
            <span className="font-mono">52W Position: {pos52}% of annual range</span>
            <span className="text-[#6C9CF5] font-mono">
              Current: {formatINR(stock.price, true)}
            </span>
          </div>

          <div className="w-full bg-white/[0.06] h-1.5 rounded-full overflow-hidden relative">
            <div
              className="bg-gradient-to-r from-[#1558c9] to-[#d4ff24] h-full rounded-full transition-all duration-500"
              style={{ width: `${pos52}%` }}
            />
          </div>

          <div className="flex justify-between text-xs text-[#6B7690] font-mono">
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
          className="lg:col-span-2 p-6 flex flex-col justify-between border-l-2 border-l-[#3C7BEA]"
        >
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#1558c9]/18 border border-[#3C7BEA]/30 flex items-center justify-center text-[#6C9CF5]">
                  <Sparkles className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <h2 className="font-serif text-lg text-[#F2F5FB]">
                    Quantitative Quick Take
                  </h2>
                  <span className="text-[11px] text-[#A3ADC2]">
                    Deterministic rule-based synthesis for {stock.symbol}
                  </span>
                </div>
              </div>

              <DataTag type="rule-based" label="Rule-based synthesis" />
            </div>

            {/* Bullets List */}
            <div className="space-y-3 mt-4">
              {quickTake.bullets.map((point, idx) => (
                <div key={idx} className="flex items-start gap-3 text-xs sm:text-sm text-[#F2F5FB]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3C7BEA] mt-2 shrink-0" />
                  <p className="leading-relaxed text-[#F2F5FB] font-normal">{point}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#A3ADC2]">
            <span className="flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#F5B84B]" strokeWidth={1.5} />
              {quickTake.label}
            </span>
            <span className="text-[#6B7690] font-mono">Simulated IST session metrics</span>
          </div>
        </Card>

        {/* Right: Peers Card (1 Col) */}
        <Card hoverable={false} className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <h2 className="font-serif text-lg text-[#F2F5FB] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.5} />
                Sector Peers
              </h2>
            </div>
            <p className="text-xs text-[#A3ADC2] mb-4">
              Comparative blue-chip equities in {stock.sector}
            </p>

            <div className="space-y-2.5">
              {peers.map((peer) => {
                const isPeerPos = peer.change >= 0;
                return (
                  <Link
                    key={peer.symbol}
                    to={`/discover/${peer.symbol}`}
                    className="block p-3 rounded-xl glass-1 hover:border-[#3C7BEA]/45 transition-all group"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#F2F5FB] group-hover:text-[#6C9CF5] transition-colors">
                          {peer.symbol}
                        </span>
                        <span className="text-[11px] text-[#A3ADC2]">
                          {peer.sector}
                        </span>
                      </div>

                      <span
                        className={`text-xs font-mono font-medium flex items-center gap-0.5 ${
                          isPeerPos ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
                        }`}
                      >
                        {isPeerPos ? (
                          <ArrowUpRight className="w-3 h-3" strokeWidth={1.5} />
                        ) : (
                          <ArrowDownRight className="w-3 h-3" strokeWidth={1.5} />
                        )}
                        {formatPercent(peer.changePercent)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-[#F2F5FB] tabular-nums">
                        {formatINR(peer.price, true)}
                      </span>
                      <Sparkline
                        data={peer.sparkline}
                        isPositive={isPeerPos}
                        width={65}
                        height={18}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.06] text-center">
            <Link
              to={`/discover?sector=${encodeURIComponent(stock.sector)}`}
              className="text-xs text-[#6C9CF5] hover:text-[#F2F5FB] font-medium transition-colors"
            >
              View all {stock.sector} equities →
            </Link>
          </div>
        </Card>
      </div>

      {/* 5. NEWS SENTIMENT (SAMPLE) CARD */}
      <Card hoverable={false} className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#F5B84B]/10 border border-[#F5B84B]/25 flex items-center justify-center text-[#F5B84B]">
              <BrainCircuit className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="font-serif text-lg text-[#F2F5FB]">
                News Sentiment (Sample Feed)
              </h2>
              <p className="text-xs text-[#A3ADC2]">
                Lexicon keyword sentiment across sample headlines · Deterministic NLP
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <DataTag type="sample" label="Sample headlines" />
            <Link
              to={`/insights?symbol=${stock.symbol}`}
              className="text-xs text-[#6C9CF5] hover:text-[#F2F5FB] flex items-center gap-1 transition-colors ml-2"
            >
              <span>Insights Feed</span>
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </div>

        {!stockSentimentSummary ? (
          <div className="py-6 text-center text-xs text-[#6B7690] italic font-mono">
            No sample news headlines available for {stock.symbol} in this demo dataset.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Top Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl glass-1 border border-white/[0.06]">
              <div className="flex items-center gap-2.5">
                <span className="text-xs text-[#A3ADC2]">Overall Polarity:</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded font-mono font-medium ${
                    stockSentimentSummary.label === 'Positive'
                      ? 'bg-[#d4ff24]/15 text-[#d4ff24]'
                      : stockSentimentSummary.label === 'Negative'
                      ? 'bg-[#FF5C70]/15 text-[#FF5C70]'
                      : 'bg-white/[0.08] text-[#A3ADC2]'
                  }`}
                >
                  {stockSentimentSummary.label}
                </span>
                <span className="font-mono text-xs font-semibold text-[#F2F5FB]">
                  {stockSentimentSummary.avgScore > 0 ? `+${stockSentimentSummary.avgScore.toFixed(2)}` : stockSentimentSummary.avgScore.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono text-[#A3ADC2]">
                <span className="text-[#d4ff24] font-medium">{stockSentimentSummary.pos} Positive</span>
                <span className="text-[#6B7690]">·</span>
                <span className="text-[#F2F5FB] font-medium">{stockSentimentSummary.neu} Neutral</span>
                <span className="text-[#6B7690]">·</span>
                <span className="text-[#FF5C70] font-medium">{stockSentimentSummary.neg} Negative</span>
              </div>
            </div>

            {/* Recent Headlines List */}
            <div className="space-y-2.5">
              {stockSentimentSummary.recent.map((h) => {
                const isPos = h.sentiment.label === 'Positive';
                const isNeg = h.sentiment.label === 'Negative';
                const borderRule = isPos
                  ? 'border-l-2 border-l-[#d4ff24]'
                  : isNeg
                  ? 'border-l-2 border-l-[#FF5C70]'
                  : 'border-l-2 border-l-[#6B7690]';

                return (
                  <div
                    key={h.id}
                    className={`p-3.5 rounded-xl glass-1 border border-white/[0.06] ${borderRule} space-y-1.5`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-[#A3ADC2]">
                          {h.topic}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            isPos
                              ? 'bg-[#d4ff24]/15 text-[#d4ff24]'
                              : isNeg
                              ? 'bg-[#FF5C70]/15 text-[#FF5C70]'
                              : 'bg-white/[0.08] text-[#A3ADC2]'
                          }`}
                        >
                          {h.sentiment.label} ({h.sentiment.score > 0 ? `+${h.sentiment.score.toFixed(2)}` : h.sentiment.score.toFixed(2)})
                        </span>
                      </div>
                      <span className="text-[11px] text-[#A3ADC2]">
                        {h.source}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-[#F2F5FB]">
                      {h.headline}
                    </p>

                    {h.sentiment.matchedTerms.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="text-[10px] text-[#6B7690]">Keywords:</span>
                        {h.sentiment.matchedTerms.map((t, idx) => (
                          <span
                            key={idx}
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                              t.negated
                                ? 'bg-[#F5B84B]/15 text-[#F5B84B] line-through'
                                : t.polarity > 0
                                ? 'bg-[#d4ff24]/10 text-[#d4ff24]'
                                : 'bg-[#FF5C70]/10 text-[#FF5C70]'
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

      {/* 6. TRACKED USER-ENTERED CALLS */}
      {trackedCalls.length > 0 && (
        <Card hoverable={false} className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#1558c9]/18 border border-[#3C7BEA]/30 flex items-center justify-center text-[#6C9CF5]">
                <Users className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div>
                <h2 className="font-serif text-lg text-[#F2F5FB]">
                  Tracked Public Calls ({trackedCalls.length})
                </h2>
                <p className="text-xs text-[#A3ADC2]">
                  User-entered public statements evaluated against real market snapshot prices
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <DataTag type="sample" label="User-entered · Public sources" />
              <Link
                to="/finfluencers?tab=tracker"
                className="text-xs text-[#6C9CF5] hover:text-[#F2F5FB] flex items-center gap-1 transition-colors ml-2"
              >
                <span>Call Tracker</span>
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {trackedCalls.map((call) => (
              <div
                key={call.id}
                className="p-4 rounded-xl glass-1 border border-white/[0.06] flex flex-col justify-between space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      to={`/finfluencers/profile/${call.profileId}`}
                      className="text-xs font-medium text-[#F2F5FB] hover:text-[#6C9CF5] transition-colors flex items-center gap-1"
                    >
                      {call.profile ? getProfileDisplayName(call.profile) : (call.profileId || 'Creator')}
                      <ExternalLink className="w-3 h-3 text-[#6B7690]" strokeWidth={1.5} />
                    </Link>
                    <span className="text-[10px] text-[#A3ADC2] font-mono block">
                      {call.profile?.platform || 'Public source'}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold tracking-wider ${
                      call.action === 'BUY'
                        ? 'bg-[#d4ff24]/15 text-[#d4ff24]'
                        : 'bg-[#FF5C70]/15 text-[#FF5C70]'
                    }`}
                  >
                    {call.action}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 border-t border-white/[0.06]">
                  <div>
                    <span className="text-[#6B7690] block text-[10px] font-mono">Entry &rarr; Exit/Target</span>
                    <span className="font-mono text-[#F2F5FB]">
                      {formatINR(call.entryPrice)} &rarr; {call.evaluation?.exitPrice ? formatINR(call.evaluation.exitPrice) : formatINR(call.targetPrice)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[#6B7690] block text-[10px] font-mono">Outcome &amp; Return</span>
                    <strong
                      className={`font-mono ${
                        typeof call.evaluation?.returnPercent === 'number'
                          ? call.evaluation.returnPercent >= 0 ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
                          : 'text-[#A3ADC2]'
                      }`}
                    >
                      {typeof call.evaluation?.returnPercent === 'number'
                        ? formatPercent(call.evaluation.returnPercent)
                        : 'N/A'}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] text-[#A3ADC2] font-mono pt-1.5 border-t border-white/[0.06]">
                  <span>Date: {call.callDate}</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[#F2F5FB]">
                    {call.evaluation?.status || 'Open'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 7. FOOTER DISCLAIMER */}
      <div className="p-3.5 rounded-xl glass-1 border border-white/[0.06] text-center text-xs text-[#A3ADC2]">
        Market data: delayed snapshot · News and finfluencers: sample data · Educational decision support · Not financial advice
      </div>
    </div>
  );
}

export default StockDetail;
