import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  PieChart as PieIcon,
  ChevronRight,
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

import { STOCKS } from '../data/stocks.js';
import { INDICES } from '../data/indices.js';
import { NEWS_HEADLINES } from '../data/news.js';
import { analyzeAll, marketMood, summarizeBySymbol } from '../lib/sentiment.js';
import { usePortfolio } from '../hooks/usePortfolio.js';
import { useCountUp } from '../hooks/useCountUp.js';
import { formatINR, formatPercent, compactNumber } from '../lib/format.js';

import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import DataTag from '../components/ui/DataTag.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';

// Custom Glass Recharts Tooltip for portfolio trajectory
function CustomChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const val = payload[0].value;
    return (
      <div className="investra-chart-tooltip text-xs space-y-1">
        <p className="font-mono text-[11px] text-[#9AA59E]">{label}</p>
        <p className="font-mono text-sm font-semibold text-[#EDEFE9] tabular-nums">
          {formatINR(val)}
        </p>
        <p className="text-[10px] text-[#66726B] font-mono">Portfolio Valuation</p>
      </div>
    );
  }
  return null;
}

// Custom Glass Tooltip for sector allocation
function CustomPieTooltip({ active, payload }) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="investra-chart-tooltip text-xs space-y-1">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: data.color }} />
          <span className="font-sans font-medium text-[#EDEFE9]">{data.name}</span>
        </div>
        <p className="font-mono text-xs font-semibold text-[#EDEFE9] tabular-nums">
          {data.count} {data.count === 1 ? 'Stock' : 'Stocks'} ({data.percentage}%)
        </p>
      </div>
    );
  }
  return null;
}

// Curated luxury palette for sector allocation (refined emerald, teal, champagne, sage, periwinkle)
const SECTOR_COLORS = [
  '#2BD48D',
  '#35E298',
  '#1FA36D',
  '#2DD4BF',
  '#38BDF8',
  '#D6B98A',
  '#A89066',
  '#818CF8',
  '#9AA59E',
];

export function Dashboard() {
  const { metrics } = usePortfolio();
  const animatedPortfolioValue = useCountUp(metrics.totalPortfolioValue, 900);

  // Compute Top 4 Gainers & Top 4 Pullbacks dynamically from STOCKS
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

  // 30-day deterministic performance curve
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

  const topHoldings = useMemo(() => {
    return [...metrics.holdings]
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [metrics.holdings]);

  const gridStocks = useMemo(() => STOCKS.slice(0, 8), []);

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
    <div className="space-y-10">
      {/* 1. EDITORIAL HERO PORTFOLIO SECTION */}
      <section className="glass-1 p-6 md:p-8 lg:p-10 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 relative z-10">
          <div className="space-y-4 max-w-2xl">
            {/* Greeting in Instrument Serif */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 mb-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#2BD48D]">
                  Quantitative Terminal
                </span>
                <DataTag type="simulated" label="Simulated portfolio" />
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#EDEFE9] tracking-tight leading-[1.12]">
                Your portfolio, <span className="italic text-[#2BD48D]">in focus</span>.
              </h2>
            </div>

            {/* Hero Value in Instrument Serif */}
            <div className="pt-2 flex items-baseline gap-4 flex-wrap">
              <span className="font-serif text-4xl sm:text-5xl lg:text-6xl font-normal text-[#EDEFE9] tabular-nums tracking-tight">
                {formatINR(animatedPortfolioValue)}
              </span>

              <div
                className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-mono font-medium tabular-nums ${
                  metrics.dayChangeAmount >= 0
                    ? 'bg-[#2BD48D]/10 text-[#2BD48D] border border-[#2BD48D]/25'
                    : 'bg-[#F0716B]/10 text-[#F0716B] border border-[#F0716B]/25'
                }`}
              >
                {metrics.dayChangeAmount >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                )}
                <span>
                  {formatINR(metrics.dayChangeAmount)} ({formatPercent(metrics.dayChangePercent)})
                </span>
                <span className="text-[#9AA59E] font-normal ml-0.5">today</span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#9AA59E] leading-relaxed max-w-xl font-sans">
              Aggregated virtual balance across liquid simulated cash and active large-cap holdings.
            </p>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0 lg:min-w-[360px]">
            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.06]">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#66726B]">Cash Available</div>
              <div className="font-mono text-sm sm:text-base font-semibold text-[#EDEFE9] tabular-nums mt-1">
                {formatINR(metrics.cash)}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.06]">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#66726B]">Invested Capital</div>
              <div className="font-mono text-sm sm:text-base font-semibold text-[#EDEFE9] tabular-nums mt-1">
                {formatINR(metrics.investedAmount)}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.06] col-span-2 sm:col-span-1">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#66726B]">Unrealized P&L</div>
              <div
                className={`font-mono text-sm sm:text-base font-semibold tabular-nums mt-1 ${
                  metrics.totalPnL >= 0 ? 'text-[#2BD48D]' : 'text-[#F0716B]'
                }`}
              >
                {formatINR(metrics.totalPnL)}
              </div>
            </div>
          </div>
        </div>

        {/* Empty State Call to Action when zero holdings */}
        {!metrics.hasHoldings && !metrics.hasTransactions && (
          <div className="mt-8 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#2BD48D]/10 border border-[#2BD48D]/25 flex items-center justify-center text-[#2BD48D] shrink-0">
                <Wallet className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <p className="text-xs text-[#9AA59E] leading-relaxed">
                Test your market thesis with <strong className="text-[#EDEFE9]">₹10,00,000</strong> virtual capital at delayed NSE snapshot prices.
              </p>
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
      </section>

      {/* ACTIVE HOLDINGS STRIP (Only shown when user has holdings) */}
      {metrics.hasHoldings && (
        <section className="glass-1 p-5 md:p-6">
          <SectionHeader
            title="Active Holdings"
            subtitle={`Top ${topHoldings.length} of ${metrics.holdings.length} simulated positions`}
            badge={<DataTag type="simulated" label="Paper Portfolio" />}
            action={
              <Button
                to="/trading"
                variant="ghost"
                size="sm"
                icon={ChevronRight}
              >
                Manage Positions
              </Button>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mt-3">
            {topHoldings.map((h) => {
              const isPos = h.unrealizedPnl >= 0;
              return (
                <Link
                  key={h.symbol}
                  to={`/discover/${h.symbol}`}
                  className="p-3.5 rounded-xl bg-white/[0.025] hover:bg-white/[0.05] border border-white/[0.06] hover:border-[#2BD48D]/30 transition-all group block"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono font-semibold text-sm text-[#EDEFE9] group-hover:text-[#2BD48D] transition-colors">
                      {h.symbol}
                    </span>
                    <span className="font-mono text-[10px] text-[#66726B]">
                      {h.qty} sh
                    </span>
                  </div>

                  <div className="text-xs text-[#9AA59E] truncate mb-2.5 font-sans">
                    {h.stockName}
                  </div>

                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-[#66726B] font-mono text-[11px]">Value</span>
                    <span className="font-mono font-medium text-[#EDEFE9] tabular-nums">
                      {formatINR(h.value)}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between text-xs mt-1">
                    <span className="text-[#66726B] font-mono text-[11px]">P&L</span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isPos ? 'text-[#2BD48D]' : 'text-[#F0716B]'
                      }`}
                    >
                      {isPos ? `+${formatINR(h.unrealizedPnl)}` : formatINR(h.unrealizedPnl)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. MARKET BENCHMARK INDICES STRIP */}
      <section>
        <SectionHeader
          title="Market Benchmarks"
          subtitle="NSE closing price snapshots across primary indices"
          badge={<DataTag type="snapshot" />}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {INDICES.map((idx) => {
            const isPos = idx.change >= 0;
            return (
              <Card
                key={idx.id}
                hoverable={true}
                className="flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-mono font-medium text-[#EDEFE9] tracking-tight">
                      {idx.name}
                    </span>
                  </div>

                  <div className="font-mono text-xl sm:text-2xl font-normal text-[#EDEFE9] tabular-nums">
                    {idx.value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>

                  <div className="flex items-center gap-1.5 mt-1.5 text-xs font-mono tabular-nums">
                    <span
                      className={`flex items-center gap-0.5 ${
                        isPos ? 'text-[#2BD48D]' : 'text-[#F0716B]'
                      }`}
                    >
                      {isPos ? (
                        <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      )}
                      {idx.change > 0 ? `+${idx.change.toFixed(2)}` : idx.change.toFixed(2)} (
                      {formatPercent(idx.changePercent)})
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between">
                  <span className="text-[10px] font-mono text-[#66726B]">Session Close</span>
                  <Sparkline
                    data={idx.sparkline}
                    isPositive={isPos}
                    width={100}
                    height={26}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 3. PERFORMANCE TRAJECTORY & SECTOR ALLOCATION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Recharts Area Chart */}
        <Card
          hoverable={false}
          className="lg:col-span-2 p-6 flex flex-col justify-between"
        >
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#EDEFE9] tracking-tight">
                  Portfolio Valuation Trajectory
                </h3>
                <DataTag type={hasRealSnapshots ? 'simulated' : 'sample'} label={hasRealSnapshots ? 'Simulated trades' : '30D Trajectory'} />
              </div>
              <p className="text-xs text-[#9AA59E] font-sans">
                {hasRealSnapshots
                  ? 'Sequential net asset value recorded after each trade'
                  : 'Simulated net asset value trajectory across sample trading intervals'}
              </p>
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
                    <stop offset="5%" stopColor="#2BD48D" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#2BD48D" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="4 4"
                  stroke="rgba(255, 255, 255, 0.05)"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#66726B', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  dy={6}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#66726B', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(val) => compactNumber(val)}
                  domain={['dataMin - 10000', 'dataMax + 10000']}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#2BD48D"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#navGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Right: Thin Ring Sector Donut */}
        <Card
          hoverable={false}
          className="p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#EDEFE9] flex items-center gap-2">
                <PieIcon className="w-4 h-4 text-[#2BD48D]" strokeWidth={1.5} />
                Sector Allocation
              </h3>
              <DataTag type="snapshot" />
            </div>
            <p className="text-xs text-[#9AA59E] mb-3">
              Distribution across NSE large-cap industries
            </p>

            <div className="w-full h-48 flex items-center justify-center relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<CustomPieTooltip />} />
                  <Pie
                    data={sectorData}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={78}
                    paddingAngle={3}
                    stroke="#070C09"
                    strokeWidth={2}
                  >
                    {sectorData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              {/* Serif centre count */}
              <div className="absolute flex flex-col items-center justify-center pointer-events-none">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#66726B]">Equities</span>
                <span className="font-serif text-2xl font-normal text-[#EDEFE9]">
                  {STOCKS.length}
                </span>
              </div>
            </div>
          </div>

          {/* Sector Legend */}
          <div className="space-y-1 mt-2 max-h-36 overflow-y-auto pr-1">
            {sectorData.map((sec) => (
              <div
                key={sec.name}
                className="flex items-center justify-between text-xs py-1 border-b border-white/[0.04] last:border-0"
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: sec.color }}
                  />
                  <span className="text-[#9AA59E] truncate text-xs font-sans">{sec.name}</span>
                </div>
                <span className="font-mono text-xs text-[#EDEFE9] tabular-nums">
                  {sec.percentage}%
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 4. SENTIMENT TEASER: QUOTE-STYLE CARD WITH SERIF TEXT */}
      <Card
        hoverable={true}
        className="p-6 md:p-8 border-l-2 border-l-[#2BD48D] relative overflow-hidden"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#2BD48D]">
                Market Mood & Lexicon Radar
              </span>
              <DataTag type="rule-based" label="Rule-based lexicon insight" />
            </div>

            {/* Serif Quote */}
            <h4 className="font-serif text-xl sm:text-2xl lg:text-3xl font-normal text-[#EDEFE9] tracking-tight leading-snug">
              &ldquo;Market mood {sentimentTeaser.mood.label.toLowerCase()}: {sentimentTeaser.topStock?.symbol} leads sentiment, while {sentimentTeaser.bottomStock?.symbol} faces headwinds.&rdquo;
            </h4>

            <p className="text-xs sm:text-sm text-[#9AA59E] leading-relaxed font-sans">
              Rule-based dictionary scoring of 40 sample financial headlines evaluates market polarity at {sentimentTeaser.mood.overallScore > 0 ? `+${sentimentTeaser.mood.overallScore.toFixed(2)}` : sentimentTeaser.mood.overallScore.toFixed(2)}.
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-4">
            <Button
              to="/insights"
              variant="secondary"
              size="sm"
              icon={ChevronRight}
              className="shrink-0"
            >
              Explore Insights
            </Button>
          </div>
        </div>
      </Card>

      {/* 5. TOP GAINERS & TOP PULLBACKS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Top Gainers */}
        <Card hoverable={false} className="p-6">
          <SectionHeader
            title="Top Market Gainers"
            subtitle="Leading positive daily session delta"
            badge={<DataTag type="snapshot" />}
          />

          <div className="divide-y divide-white/[0.04]">
            {topGainers.map((stock) => (
              <Link
                key={stock.symbol}
                to={`/discover/${stock.symbol}`}
                className="py-3 flex items-center justify-between gap-3 first:pt-0 last:pb-0 group hover:bg-white/[0.02] px-2 -mx-2 rounded-xl transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#2BD48D]/10 border border-[#2BD48D]/20 flex items-center justify-center text-[#2BD48D] shrink-0">
                    <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium text-sm text-[#EDEFE9] group-hover:text-[#2BD48D] transition-colors">
                        {stock.symbol}
                      </span>
                      <span className="text-[11px] text-[#66726B] font-sans">
                        {stock.sector}
                      </span>
                    </div>
                    <p className="text-xs text-[#9AA59E] truncate">{stock.name}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0 text-right">
                  <Sparkline
                    data={stock.sparkline}
                    isPositive={true}
                    width={75}
                    height={24}
                  />

                  <div className="min-w-[70px]">
                    <div className="font-mono text-xs sm:text-sm font-medium text-[#EDEFE9] tabular-nums">
                      {formatINR(stock.price, true)}
                    </div>
                    <div className="font-mono text-xs text-[#2BD48D] tabular-nums">
                      {formatPercent(stock.changePercent)}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        {/* Top Pullbacks */}
        <Card hoverable={false} className="p-6">
          <SectionHeader
            title="Top Market Pullbacks"
            subtitle="Leading downward daily price moves"
            badge={<DataTag type="snapshot" />}
          />

          <div className="divide-y divide-white/[0.04]">
            {topLosers.map((stock) => (
              <Link
                key={stock.symbol}
                to={`/discover/${stock.symbol}`}
                className="py-3 flex items-center justify-between gap-3 first:pt-0 last:pb-0 group hover:bg-white/[0.02] px-2 -mx-2 rounded-xl transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#F0716B]/10 border border-[#F0716B]/20 flex items-center justify-center text-[#F0716B] shrink-0">
                    <ArrowDownRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium text-sm text-[#EDEFE9] group-hover:text-[#F0716B] transition-colors">
                        {stock.symbol}
                      </span>
                      <span className="text-[11px] text-[#66726B] font-sans">
                        {stock.sector}
                      </span>
                    </div>
                    <p className="text-xs text-[#9AA59E] truncate">{stock.name}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0 text-right">
                  <Sparkline
                    data={stock.sparkline}
                    isPositive={false}
                    width={75}
                    height={24}
                  />

                  <div className="min-w-[70px]">
                    <div className="font-mono text-xs sm:text-sm font-medium text-[#EDEFE9] tabular-nums">
                      {formatINR(stock.price, true)}
                    </div>
                    <div className="font-mono text-xs text-[#F0716B] tabular-nums">
                      {formatPercent(stock.changePercent)}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {/* 6. CURATED LARGE-CAP EQUITIES GRID */}
      <section>
        <SectionHeader
          title="Curated NSE Blue-Chip Universe"
          subtitle="Foundational large-cap equities with historical closes and valuation multiples"
          badge={<DataTag type="snapshot" />}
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
                  className="p-5 flex flex-col justify-between h-full group-hover:border-[#2BD48D]/35"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono font-semibold text-base text-[#EDEFE9] group-hover:text-[#2BD48D] transition-colors">
                        {stock.symbol}
                      </span>
                      <span className="font-mono text-[11px] text-[#66726B]">
                        {stock.sector}
                      </span>
                    </div>

                    <p className="text-xs text-[#9AA59E] truncate mb-4 font-sans">
                      {stock.name}
                    </p>

                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-lg font-medium text-[#EDEFE9] tabular-nums">
                        {formatINR(stock.price, true)}
                      </span>

                      <span
                        className={`font-mono text-xs tabular-nums flex items-center gap-0.5 ${
                          isPos ? 'text-[#2BD48D]' : 'text-[#F0716B]'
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

                  <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between">
                    <span className="text-[10px] font-mono text-[#66726B]">90D Closes</span>
                    <Sparkline
                      data={stock.sparkline}
                      isPositive={isPos}
                      width={90}
                      height={24}
                    />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 7. NEUTRAL FINFLUENCER PUBLIC TRACKER CARD (As requested: no "Audit", no "Credibility Radar") */}
      <Card hoverable={false} className="p-5 sm:p-6 border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-[#2BD48D] shrink-0">
              <Users className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-sans font-medium text-sm sm:text-base text-[#EDEFE9]">
                  Finfluencer Public Tracker
                </h4>
                <DataTag type="sample" label="User-entered · Snapshot evaluated" />
              </div>
              <p className="text-xs text-[#9AA59E] mt-0.5 leading-relaxed">
                Track public finfluencer calls against real market snapshot prices. Profiles and calls are user-entered from public sources.
              </p>
            </div>
          </div>

          <Button
            to="/finfluencers"
            variant="secondary"
            size="sm"
            icon={ChevronRight}
            className="self-start sm:self-auto shrink-0"
          >
            Open Finfluencers
          </Button>
        </div>
      </Card>

      {/* 8. QUIET FOOTER DISCLAIMER */}
      <div className="py-4 border-t border-white/[0.04] text-center text-[11px] font-mono text-[#66726B]">
        Market data: delayed snapshot · News & demo data: sample fixtures · Not financial advice
      </div>
    </div>
  );
}

export default Dashboard;
