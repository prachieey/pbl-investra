import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  PieChart as PieIcon,
  ChevronRight,
  Zap,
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
  PieChart,
  Pie,
  Cell,
} from 'recharts';

import { STOCKS, isUsingMarketSnapshot } from '../data/stocks.js';
import { INDICES } from '../data/indices.js';
import { NEWS_HEADLINES } from '../data/news.js';
import { analyzeAll, marketMood, summarizeBySymbol } from '../lib/sentiment.js';
import { usePortfolio } from '../hooks/usePortfolio.js';
import { useCountUp } from '../hooks/useCountUp.js';
import { formatINR, formatPercent, compactNumber } from '../lib/format.js';

import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import SnapshotBadge from '../components/ui/SnapshotBadge.jsx';
import DemoBadge from '../components/ui/DemoBadge.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';

// Custom dark Recharts tooltip for portfolio chart
function CustomChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const val = payload[0].value;
    return (
      <div className="bg-[#0E0F14]/95 backdrop-blur-xl border border-white/15 p-3 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.85)] text-xs">
        <p className="text-slate-400 font-medium mb-1">{label}</p>
        <p className="font-heading text-sm font-bold text-white tabular-nums">
          {formatINR(val)}
        </p>
        <p className="text-[10px] text-slate-500 mt-1">Portfolio Valuation</p>
      </div>
    );
  }
  return null;
}

// Custom tooltip for sector donut
function CustomPieTooltip({ active, payload }) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-[#0E0F14]/95 backdrop-blur-xl border border-white/15 p-3 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.85)] text-xs">
        <div className="flex items-center gap-2 mb-1">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: data.color }} />
          <span className="font-semibold text-slate-200">{data.name}</span>
        </div>
        <p className="font-heading font-bold text-white tabular-nums">
          {data.count} {data.count === 1 ? 'Stock' : 'Stocks'} ({data.percentage}%)
        </p>
      </div>
    );
  }
  return null;
}

const SECTOR_COLORS = [
  '#10B981', // emerald
  '#34D399', // emerald light
  '#059669', // emerald dark
  '#2DD4BF', // teal
  '#38BDF8', // sky
  '#818CF8', // indigo
  '#F59E0B', // amber
  '#FB923C', // orange
  '#A78BFA', // violet
];

export function Dashboard() {
  const { metrics } = usePortfolio();

  // Animated count-up for portfolio value
  const animatedPortfolioValue = useCountUp(metrics.totalPortfolioValue, 1100);

  // Compute Top 4 Gainers & Top 4 Losers dynamically from STOCKS
  const { topGainers, topLosers } = useMemo(() => {
    const sorted = [...STOCKS].sort((a, b) => b.changePercent - a.changePercent);
    return {
      topGainers: sorted.slice(0, 4),
      topLosers: sorted.slice(-4).reverse(),
    };
  }, []);

  // Compute Sector Allocation from STOCKS
  const sectorData = useMemo(() => {
    const counts = {};
    STOCKS.forEach((stock) => {
      counts[stock.sector] = (counts[stock.sector] || 0) + 1;
    });

    const total = STOCKS.length;
    return Object.keys(counts).map((sector, index) => ({
      name: sector,
      count: counts[sector],
      percentage: Math.round((counts[sector] / total) * 100),
      color: SECTOR_COLORS[index % SECTOR_COLORS.length],
    }));
  }, []);

  // 30-day deterministic sample performance curve for portfolio area chart
  const samplePerformanceSeries = useMemo(() => {
    const points = [];
    const baseVal = metrics.totalPortfolioValue;
    const relativeRatios = [
      0.952, 0.958, 0.954, 0.961, 0.967, 0.963, 0.972, 0.969, 0.975, 0.982,
      0.979, 0.985, 0.981, 0.988, 0.991, 0.987, 0.993, 0.989, 0.994, 0.991,
      0.995, 0.992, 0.997, 0.993, 0.996, 0.998, 0.994, 0.997, 0.999, 1.0,
    ];

    const today = new Date('2026-10-22');
    for (let i = 0; i < relativeRatios.length; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - (relativeRatios.length - 1 - i));
      points.push({
        date: d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        value: Math.round(baseVal * relativeRatios[i]),
      });
    }
    return points;
  }, [metrics.totalPortfolioValue]);

  // Check if real snapshots exist (2 or more trades/snapshots)
  const hasRealSnapshots = (metrics.snapshots || []).length >= 2;

  const chartSeries = useMemo(() => {
    if (hasRealSnapshots) {
      return metrics.snapshots.map((snap, idx) => {
        const d = new Date(snap.timestamp);
        const timeLabel = d.toLocaleDateString('en-IN', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        return {
          date: `Trade ${idx + 1} (${timeLabel})`,
          value: snap.totalValue,
        };
      });
    }
    return samplePerformanceSeries;
  }, [hasRealSnapshots, metrics.snapshots, samplePerformanceSeries]);

  // Top 5 holdings by current market value
  const topHoldings = useMemo(() => {
    return [...metrics.holdings]
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [metrics.holdings]);

  // First 8 stocks for the stock cards grid
  const gridStocks = useMemo(() => STOCKS.slice(0, 8), []);

  // Computed sentiment insight teaser for Dashboard
  const sentimentTeaser = useMemo(() => {
    const analyzed = analyzeAll(NEWS_HEADLINES);
    const mood = marketMood(analyzed);
    const summaries = summarizeBySymbol(analyzed).sort(
      (a, b) => b.averageScore - a.averageScore
    );
    const topStock = summaries[0];
    const bottomStock = summaries[summaries.length - 1];
    return {
      mood,
      topStock,
      bottomStock,
    };
  }, []);

  return (
    <div className="space-y-8">
      {/* 1. HERO PORTFOLIO SUMMARY CARD */}
      <Card
        hoverable={false}
        className="relative overflow-hidden bg-gradient-to-br from-[#122620] via-[#0D1F19] to-[#081511] border-emerald-500/25 p-6 md:p-8"
      >
        <div className="absolute -right-16 -top-16 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Simulated Portfolio
              </span>
              <DemoBadge text="Virtual Portfolio" />
            </div>

            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-3xl sm:text-4xl lg:text-5xl font-black font-heading text-slate-100 tabular-nums">
                {formatINR(animatedPortfolioValue)}
              </span>

              <div
                className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold ${
                  metrics.dayChangeAmount >= 0
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-red-500/15 text-red-300 border border-red-500/30'
                }`}
              >
                {metrics.dayChangeAmount >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                <span>
                  {formatINR(metrics.dayChangeAmount)} ({formatPercent(metrics.dayChangePercent)})
                </span>
                <span className="text-slate-400 font-normal ml-0.5">Today</span>
              </div>
            </div>

            <p className="text-xs text-slate-400 mt-2">
              Aggregated virtual balance across paper cash and open simulated positions.
            </p>
          </div>

          {/* Quick Metrics Breakdown */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0">
            <div className="p-3 rounded-xl bg-[#081410]/70 border border-emerald-500/15">
              <div className="text-[11px] text-slate-400">Cash Available</div>
              <div className="text-sm sm:text-base font-bold font-heading text-slate-200 tabular-nums mt-0.5">
                {formatINR(metrics.cash)}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#081410]/70 border border-emerald-500/15">
              <div className="text-[11px] text-slate-400">Invested Capital</div>
              <div className="text-sm sm:text-base font-bold font-heading text-slate-200 tabular-nums mt-0.5">
                {formatINR(metrics.investedAmount)}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#081410]/70 border border-emerald-500/15 col-span-2 sm:col-span-1">
              <div className="text-[11px] text-slate-400">Total Unrealized P&L</div>
              <div
                className={`text-sm sm:text-base font-bold font-heading tabular-nums mt-0.5 ${
                  metrics.totalPnL >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatINR(metrics.totalPnL)} ({formatPercent(metrics.totalPnLPercent)})
              </div>
            </div>
          </div>
        </div>

        {/* Empty state invitation if user hasn't bought any holdings yet and no transactions */}
        {!metrics.hasHoldings && !metrics.hasTransactions && (
          <div className="mt-6 pt-5 border-t border-emerald-500/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-emerald-500/5 -mx-6 -mb-6 md:-mx-8 md:-mb-8 p-5 md:px-8">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-200">
                  Ready to test your investment thesis?
                </p>
                <p className="text-xs text-slate-400">
                  Start with ₹10,00,000 virtual cash and trade top NSE equities with zero financial risk.
                </p>
              </div>
            </div>

            <Button
              to="/trading"
              variant="primary"
              size="sm"
              icon={TrendingUp}
              className="shrink-0"
            >
              Start Paper Trading
            </Button>
          </div>
        )}
      </Card>

      {/* COMPACT YOUR HOLDINGS CARD (Shown only when holdings exist) */}
      {metrics.hasHoldings && (
        <Card hoverable={false} className="p-5 border-emerald-500/25">
          <SectionHeader
            title="Your Active Paper Holdings"
            subtitle={`Top ${topHoldings.length} of ${metrics.holdings.length} open position${metrics.holdings.length === 1 ? '' : 's'} by valuation`}
            badge={<DemoBadge text="Virtual Portfolio" />}
            action={
              <Button
                to="/trading"
                variant="outline"
                size="sm"
                icon={ChevronRight}
              >
                Manage in Trading
              </Button>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mt-2">
            {topHoldings.map((h) => {
              const isPos = h.unrealizedPnl >= 0;
              return (
                <Link
                  key={h.symbol}
                  to={`/discover/${h.symbol}`}
                  className="p-3.5 rounded-xl bg-[#081511] hover:bg-emerald-500/10 border border-emerald-500/15 hover:border-emerald-500/35 transition-all group block"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-heading font-bold text-sm text-slate-100 group-hover:text-emerald-300 transition-colors">
                      {h.symbol}
                    </span>
                    <Badge variant="slate" size="sm">
                      {h.qty} sh
                    </Badge>
                  </div>

                  <div className="text-xs text-slate-400 truncate mb-2">
                    {h.stockName}
                  </div>

                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-slate-400">Value</span>
                    <span className="font-heading font-bold text-slate-200 tabular-nums">
                      {formatINR(h.value)}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between text-xs mt-1">
                    <span className="text-slate-400">P&L</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        isPos ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {isPos ? `+${formatINR(h.unrealizedPnl)}` : formatINR(h.unrealizedPnl)} ({formatPercent(h.unrealizedPnlPercent)})
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </Card>
      )}

      {/* 2. MARKET OVERVIEW ROW (4 INDICES) */}
      <section>
        <SectionHeader
          title="Market Benchmark Indices"
          subtitle="Delayed / end-of-day snapshot of major Indian stock exchange benchmarks"
          badge={<SnapshotBadge isFallback={!isUsingMarketSnapshot} />}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {INDICES.map((idx) => {
            const isPos = idx.change >= 0;
            return (
              <Card
                key={idx.id}
                hoverable={true}
                className="flex flex-col justify-between p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-slate-300">
                      {idx.name}
                    </span>
                    <SnapshotBadge isFallback={idx.isFallback} />
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-bold font-heading text-slate-100 tabular-nums">
                      {idx.value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 mt-1 text-xs font-medium">
                    <span
                      className={`flex items-center gap-0.5 ${
                        isPos ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {isPos ? (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      )}
                      {idx.change > 0 ? `+${idx.change.toFixed(2)}` : idx.change.toFixed(2)} (
                      {formatPercent(idx.changePercent)})
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-emerald-500/10 flex items-center justify-between">
                  <span className="text-[10px] text-slate-500">Day Trend</span>
                  <Sparkline
                    data={idx.sparkline}
                    isPositive={isPos}
                    width={110}
                    height={32}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 3. PORTFOLIO PERFORMANCE AREA CHART & SECTOR ALLOCATION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Area Chart (2 Cols) */}
        <Card
          hoverable={false}
          className="lg:col-span-2 p-5 sm:p-6 flex flex-col justify-between"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-base font-bold font-heading text-slate-100">
                  {hasRealSnapshots
                    ? 'Your portfolio value after each trade (simulated prices)'
                    : 'Portfolio Performance Trajectory'}
                </h3>
                {hasRealSnapshots ? (
                  <DemoBadge text="Audited paper trades" />
                ) : (
                  <DemoBadge text="Sample performance (demo)" variant="amber" />
                )}
              </div>
              <p className="text-xs text-slate-400">
                {hasRealSnapshots
                  ? 'Sequential net asset value recorded after each simulated trade'
                  : '30-day simulated net asset value (NAV) trajectory'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="emerald" size="sm">
                {hasRealSnapshots ? `${metrics.snapshots.length} Snapshots` : '30D Simulated'}
              </Badge>
            </div>
          </div>

          <div className="w-full h-72 sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartSeries}
                margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="navGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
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
                  tickFormatter={(val) => compactNumber(val)}
                  domain={['dataMin - 10000', 'dataMax + 10000']}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#navGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Right: Sector Allocation Donut Chart */}
        <Card
          hoverable={false}
          className="p-5 sm:p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <h3 className="text-base font-bold font-heading text-slate-100 flex items-center gap-2">
                <PieIcon className="w-4 h-4 text-emerald-400" />
                Sector Allocation
              </h3>
              <SnapshotBadge isFallback={!isUsingMarketSnapshot} />
            </div>
            <p className="text-xs text-slate-400 mb-3">
              Distribution of covered NSE large-cap industries
            </p>

            <div className="w-full h-48 flex items-center justify-center relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<CustomPieTooltip />} />
                  <Pie
                    data={sectorData}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                    stroke="#0D1322"
                    strokeWidth={2}
                  >
                    {sectorData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xs text-slate-400">Total</span>
                <span className="font-heading font-bold text-lg text-slate-100">
                  {STOCKS.length}
                </span>
              </div>
            </div>
          </div>

          {/* Sector Breakdown Legend */}
          <div className="space-y-1.5 mt-2 max-h-40 overflow-y-auto pr-1">
            {sectorData.map((sec) => (
              <div
                key={sec.name}
                className="flex items-center justify-between text-xs py-1 border-b border-emerald-500/10 last:border-0"
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: sec.color }}
                  />
                  <span className="text-slate-300 truncate">{sec.name}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-400 shrink-0 font-medium tabular-nums">
                  <span>{sec.percentage}%</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 4. AI INSIGHT TEASER CARD */}
      <Card
        hoverable={true}
        className="relative overflow-hidden bg-gradient-to-r from-[#102922] via-[#0E201B] to-[#0A1713] border-emerald-500/30 p-5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400/20 to-teal-500/30 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.2)] shrink-0">
              <Zap className="w-6 h-6" />
            </div>

            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Investra Sentiment Radar
                </span>
                <DemoBadge text="Rule-based demo insight" variant="amber" />
              </div>

              <h4 className="text-base sm:text-lg font-bold font-heading text-slate-100 mb-1">
                "Market mood {sentimentTeaser.mood.label.toLowerCase()}: {sentimentTeaser.topStock?.symbol} leads sentiment, {sentimentTeaser.bottomStock?.symbol} faces headwinds"
              </h4>

              <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
                Rule-based keyword scoring of 40 sample fictional headlines indicates {sentimentTeaser.mood.summaryText.toLowerCase()} {sentimentTeaser.topStock?.symbol} registered the highest average sentiment (+{sentimentTeaser.topStock?.averageScore.toFixed(2)}), while {sentimentTeaser.bottomStock?.symbol} recorded the weakest score ({sentimentTeaser.bottomStock?.averageScore > 0 ? '+' : ''}{sentimentTeaser.bottomStock?.averageScore.toFixed(2)}).
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-3">
            <div className="hidden md:flex flex-col text-right">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Mood Polarity</span>
              <span className="text-sm font-bold font-heading text-emerald-400">
                {sentimentTeaser.mood.overallScore > 0 ? `+${sentimentTeaser.mood.overallScore.toFixed(2)}` : sentimentTeaser.mood.overallScore.toFixed(2)} ({sentimentTeaser.mood.label})
              </span>
            </div>

            <Button
              to="/insights"
              variant="secondary"
              size="sm"
              icon={ChevronRight}
              className="shrink-0"
            >
              Explore AI Insights
            </Button>
          </div>
        </div>
      </Card>

      {/* 5. TOP GAINERS & TOP LOSERS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Top Gainers */}
        <Card hoverable={false} className="p-5">
          <SectionHeader
            title="Top Market Gainers"
            subtitle="Leading positive daily price performance"
            badge={<SnapshotBadge isFallback={!isUsingMarketSnapshot} />}
          />

          <div className="divide-y divide-emerald-500/10">
            {topGainers.map((stock) => (
              <Link
                key={stock.symbol}
                to={`/discover/${stock.symbol}`}
                className="py-3 flex items-center justify-between gap-3 first:pt-0 last:pb-0 group hover:bg-emerald-500/5 px-2 -mx-2 rounded-xl transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-200 group-hover:text-emerald-300 transition-colors">
                        {stock.symbol}
                      </span>
                      <Badge variant="slate" size="sm">
                        {stock.sector}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-400 truncate">{stock.name}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0 text-right">
                  <Sparkline
                    data={stock.sparkline}
                    isPositive={true}
                    width={80}
                    height={26}
                  />

                  <div className="min-w-[70px]">
                    <div className="font-heading font-semibold text-slate-200 text-sm tabular-nums">
                      {formatINR(stock.price, true)}
                    </div>
                    <div className="text-xs font-semibold text-emerald-400 tabular-nums">
                      {formatPercent(stock.changePercent)}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        {/* Top Losers */}
        <Card hoverable={false} className="p-5">
          <SectionHeader
            title="Top Market Pullbacks"
            subtitle="Leading downward daily price moves"
            badge={<SnapshotBadge isFallback={!isUsingMarketSnapshot} />}
          />

          <div className="divide-y divide-emerald-500/10">
            {topLosers.map((stock) => (
              <Link
                key={stock.symbol}
                to={`/discover/${stock.symbol}`}
                className="py-3 flex items-center justify-between gap-3 first:pt-0 last:pb-0 group hover:bg-red-500/5 px-2 -mx-2 rounded-xl transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0">
                    <ArrowDownRight className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-200 group-hover:text-red-300 transition-colors">
                        {stock.symbol}
                      </span>
                      <Badge variant="slate" size="sm">
                        {stock.sector}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-400 truncate">{stock.name}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0 text-right">
                  <Sparkline
                    data={stock.sparkline}
                    isPositive={false}
                    width={80}
                    height={26}
                  />

                  <div className="min-w-[70px]">
                    <div className="font-heading font-semibold text-slate-200 text-sm tabular-nums">
                      {formatINR(stock.price, true)}
                    </div>
                    <div className="text-xs font-semibold text-red-400 tabular-nums">
                      {formatPercent(stock.changePercent)}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {/* 6. STOCK CARDS GRID (8 STOCKS) */}
      <section>
        <SectionHeader
          title="Curated NSE Blue-Chip Watchlist"
          subtitle="Key foundational large-caps with 90-day closing price histories"
          badge={<SnapshotBadge isFallback={!isUsingMarketSnapshot} />}
          action={
            <Button
              to="/discover"
              variant="outline"
              size="sm"
              icon={ChevronRight}
            >
              View All 16 Stocks
            </Button>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {gridStocks.map((stock) => {
            const isPos = stock.change >= 0;
            return (
              <Link
                key={stock.symbol}
                to={`/discover/${stock.symbol}`}
                className="group block"
              >
                <Card
                  hoverable={true}
                  className="p-4 flex flex-col justify-between h-full group-hover:border-emerald-500/40"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-heading font-bold text-base text-slate-100 group-hover:text-emerald-300 transition-colors">
                        {stock.symbol}
                      </span>
                      <SnapshotBadge isFallback={stock.isFallback} />
                    </div>

                    <p className="text-xs text-slate-400 truncate mb-3">
                      {stock.name}
                    </p>

                    <div className="mb-3">
                      <Badge variant="slate" size="sm">
                        {stock.sector}
                      </Badge>
                    </div>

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

                  <div className="mt-4 pt-3 border-t border-emerald-500/10 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">90D Trend</span>
                    <Sparkline
                      data={stock.sparkline}
                      isPositive={isPos}
                      width={100}
                      height={28}
                    />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 7. FINFLUENCER CREDIBILITY RADAR TEASER */}
      <Card hoverable={false} className="p-4 sm:p-5 border-emerald-500/20 bg-gradient-to-r from-[#07130F] to-[#0A1D16]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold font-heading text-slate-100">
                  Finfluencer Credibility Radar
                </h4>
                <DemoBadge text="Sample data • Rule-based" variant="amber" />
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Audit fictional social media financial analysts with transparent hit rates and risk discipline signals.
              </p>
            </div>
          </div>

          <Button
            to="/finfluencers"
            variant="outline"
            size="sm"
            icon={ChevronRight}
            className="self-start sm:self-auto shrink-0"
          >
            Explore 8 Creator Audits
          </Button>
        </div>
      </Card>

      {/* 8. FOOTER DISCLAIMER */}
      <div className="p-3.5 rounded-xl bg-[#081310] border border-emerald-500/15 text-center text-xs text-slate-400">
        Market data: delayed snapshot • News and finfluencers: sample data • Not financial advice
      </div>
    </div>
  );
}

export default Dashboard;
