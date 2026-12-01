/**
 * Dashboard Page (`src/pages/Dashboard.jsx`) — Route: `/`
 *
 * Purpose:
 *   The main landing overview combining:
 *   - Indian market indices (NIFTY 50, SENSEX, BANK NIFTY, NIFTY IT) with live quote overlay
 *   - Top gainers/losers and sector breakdown from the 16-stock NSE dataset
 *   - Rule-based market mood summary (`utils/sentiment.js`)
 *   - Virtual portfolio value & P&L widget (`hooks/usePortfolio.js`) for signed-in / demo users
 */

import React, { useMemo, useState } from 'react';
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
import { analyzeAll, marketMood, summarizeBySymbol } from '../utils/sentiment.js';
import { usePortfolio } from '../hooks/usePortfolio.js';
import { useAuth } from '../hooks/useAuth.js';
import { useMarketData } from '../hooks/useMarketData.js';
import { useCountUp } from '../hooks/useCountUp.js';
import { getDashboardTip } from '../utils/userConstants.js';
import { formatINR, formatPercent, compactNumber } from '../utils/format.js';

import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import DataTag from '../components/ui/DataTag.jsx';
import Sparkline from '../components/ui/Sparkline.jsx';
import SectionHeader from '../components/ui/SectionHeader.jsx';

// Custom Glass Recharts Tooltip for portfolio / benchmark trajectory
function CustomChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const point = payload[0].payload;
    const val = payload[0].value;
    const isBenchmark = Boolean(point?.isBenchmark);
    return (
      <div className="investra-chart-tooltip text-xs space-y-1">
        <p className="font-mono text-[11px] text-[#A3ADC2]">{label}</p>
        <p className="font-mono text-sm font-semibold text-[#F2F5FB] tabular-nums">
          {isBenchmark
            ? Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : formatINR(val)}
        </p>
        <p className="text-[10px] text-[#6B7690] font-mono">
          {point?.subtitle || 'Portfolio Valuation'}
        </p>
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
          <span className="font-sans font-medium text-[#F2F5FB]">{data.name}</span>
        </div>
        <p className="font-mono text-xs font-semibold text-[#F2F5FB] tabular-nums">
          {data.valueLabel} ({data.percentage}%)
        </p>
      </div>
    );
  }
  return null;
}

// Curated 8-colour palette built from Electric Cobalt, Acid Lime, Ice-White, and Slate
const SECTOR_COLORS = [
  '#3C7BEA',
  '#d4ff24',
  '#6C9CF5',
  '#DDE6FF',
  '#1558c9',
  '#9CC20E',
  '#8A94AB',
  '#4B5B78',
];

export function Dashboard() {
  const { metrics } = usePortfolio();
  const { user, isDemo, hasAccess, enterDemoMode, openLoginPrompt } = useAuth();
  const { version: marketVersion } = useMarketData();
  const profileTip = user ? getDashboardTip(user.experienceLevel) : null;
  const animatedPortfolioValue = useCountUp(metrics.totalPortfolioValue, 900);

  const [trajectoryView, setTrajectoryView] = useState('auto'); // 'auto' | 'mtm' | 'ledger' | 'benchmark'
  const [sectorView, setSectorView] = useState('auto'); // 'auto' | 'portfolio' | 'universe'

  // Compute Top 4 Gainers & Top 4 Pullbacks dynamically from STOCKS
  const { topGainers, topLosers } = useMemo(() => {
    void marketVersion;
    const sorted = [...STOCKS].sort((a, b) => b.changePercent - a.changePercent);
    return {
      topGainers: sorted.slice(0, 4),
      topLosers: sorted.slice(-4).reverse(),
    };
  }, [marketVersion]);

  // Compute Universe Sector Mix (16 covered stocks)
  const universeSectorData = useMemo(() => {
    const counts = {};
    STOCKS.forEach((stock) => {
      counts[stock.sector] = (counts[stock.sector] || 0) + 1;
    });

    const total = STOCKS.length;
    return Object.keys(counts).map((sector, index) => ({
      name: sector,
      metricValue: counts[sector],
      valueLabel: `${counts[sector]} ${counts[sector] === 1 ? 'Stock' : 'Stocks'}`,
      percentage: Math.round((counts[sector] / total) * 100),
      color: SECTOR_COLORS[index % SECTOR_COLORS.length],
    }));
  }, []);

  // Compute User's Actual Portfolio Sector & Cash Exposure
  const portfolioSectorData = useMemo(() => {
    const totalVal = metrics.totalPortfolioValue || 1;
    const bySector = {};
    (metrics.holdings || []).forEach((h) => {
      const sec = h.sector || 'Equities';
      bySector[sec] = (bySector[sec] || 0) + h.value;
    });

    const slices = Object.entries(bySector)
      .sort((a, b) => b[1] - a[1])
      .map(([sector, val], idx) => ({
        name: sector,
        metricValue: Math.round(val),
        valueLabel: formatINR(val),
        percentage: Math.round((val / totalVal) * 1000) / 10,
        color: SECTOR_COLORS[idx % SECTOR_COLORS.length],
      }));

    if (metrics.cash > 0 || slices.length === 0) {
      slices.push({
        name: 'Liquid Cash',
        metricValue: Math.max(1, Math.round(metrics.cash)),
        valueLabel: formatINR(metrics.cash),
        percentage: Math.round((metrics.cash / totalVal) * 1000) / 10,
        color: '#4B5B78',
      });
    }
    return slices;
  }, [metrics.holdings, metrics.cash, metrics.totalPortfolioValue]);

  const activeSectorView =
    sectorView === 'auto' ? (metrics.hasHoldings ? 'portfolio' : 'universe') : sectorView;
  const sectorData = activeSectorView === 'portfolio' ? portfolioSectorData : universeSectorData;

  // Real 30-day NIFTY 50 benchmark curve (used when portfolio has 0 positions/trades — no fake gains)
  const benchmarkSeries = useMemo(() => {
    void marketVersion;
    const nifty = INDICES.find((i) => i.id === 'nifty-50') || INDICES[0];
    const hist = Array.isArray(nifty?.history) ? nifty.history.slice(-30) : [];
    if (hist.length >= 2) {
      return hist.map((pt) => {
        const dateObj = new Date(pt.date);
        const label = isNaN(dateObj.getTime())
          ? pt.date
          : dateObj.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
        return {
          date: label,
          value: pt.close,
          isBenchmark: true,
          subtitle: `${nifty.name} Daily Close`,
        };
      });
    }
    return (nifty?.sparkline || []).map((val, idx) => ({
      date: `D-${(nifty.sparkline.length || 1) - idx}`,
      value: val,
      isBenchmark: true,
      subtitle: `${nifty?.name || 'NIFTY 50'} Close`,
    }));
  }, [marketVersion]);

  // Real 30-day Mark-to-Market curve for current holdings + liquid cash
  const holdingsMtmSeries = useMemo(() => {
    void marketVersion;
    if (!metrics.hasHoldings) return [];
    const refStock = STOCKS[0];
    const refHistory = Array.isArray(refStock?.history) ? refStock.history.slice(-30) : [];
    if (refHistory.length === 0) return [];

    const stockMap = new Map(STOCKS.map((s) => [s.symbol, s]));
    const len = refHistory.length;

    return refHistory.map((refPt, idx) => {
      const offsetFromEnd = len - 1 - idx;
      let holdingsSum = 0;
      for (const h of metrics.holdings) {
        const st = stockMap.get(h.symbol);
        const stHist = st?.history || [];
        const targetIdx = stHist.length - 1 - offsetFromEnd;
        const closePrice =
          targetIdx >= 0 && stHist[targetIdx]
            ? stHist[targetIdx].close
            : st?.price ?? h.avgPrice;
        holdingsSum += h.qty * closePrice;
      }
      return {
        date: refPt.date,
        value: Math.round((metrics.cash + holdingsSum) * 100) / 100,
        isBenchmark: false,
        subtitle: 'Holdings + Cash (30D MTM)',
      };
    });
  }, [metrics.hasHoldings, metrics.holdings, metrics.cash, marketVersion]);

  const hasRealSnapshots = (metrics.snapshots || []).length >= 2;

  const ledgerSeries = useMemo(() => {
    if (!hasRealSnapshots) return [];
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
        isBenchmark: false,
        subtitle: 'Recorded Post-Trade Equity',
      };
    });
  }, [hasRealSnapshots, metrics.snapshots]);

  const activeTrajectoryMode = useMemo(() => {
    if (trajectoryView === 'mtm' && metrics.hasHoldings) return 'mtm';
    if (trajectoryView === 'ledger' && hasRealSnapshots) return 'ledger';
    if (trajectoryView === 'benchmark') return 'benchmark';
    if (metrics.hasHoldings) return 'mtm';
    if (hasRealSnapshots) return 'ledger';
    return 'benchmark';
  }, [trajectoryView, metrics.hasHoldings, hasRealSnapshots]);

  const chartSeries =
    activeTrajectoryMode === 'mtm'
      ? holdingsMtmSeries
      : activeTrajectoryMode === 'ledger'
        ? ledgerSeries
        : benchmarkSeries;

  const topHoldings = useMemo(() => {
    return [...metrics.holdings]
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [metrics.holdings]);

  const gridStocks = useMemo(() => {
    void marketVersion;
    return STOCKS.slice(0, 8).map((s) => ({
      ...s,
      sparkline: Array.isArray(s.sparkline) ? [...s.sparkline] : [],
    }));
  }, [marketVersion]);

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
      {/* Tailored One-Line Welcome Tip */}
      {user && profileTip && (
        <div className="px-4 py-3 rounded-xl glass-1 border-l-2 border-l-[#3C7BEA] flex items-center justify-between gap-3 flex-wrap text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase shrink-0 ${
                isDemo
                  ? 'bg-[#F5B84B]/20 text-[#F5B84B] border border-[#F5B84B]/35'
                  : 'bg-[#1558c9]/20 text-[#6C9CF5] border border-[#3C7BEA]/30'
              }`}
            >
              {isDemo ? 'Demo Mode' : user.experienceLevel}
            </span>
            <p className="text-[#F2F5FB] leading-snug">{profileTip}</p>
          </div>
          <Link
            to="/profile"
            className="text-[11px] font-mono text-[#6C9CF5] hover:text-[#F2F5FB] transition-colors shrink-0"
          >
            {isDemo ? 'Demo Info →' : 'Profile →'}
          </Link>
        </div>
      )}

      {/* 1. EDITORIAL HERO SECTION (Authenticated / Demo Portfolio vs Public Guest Welcome) */}
      {hasAccess ? (
        <section className="glass-hero p-6 md:p-8 lg:p-10 relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 relative z-10">
            <div className="space-y-4 max-w-2xl">
              {/* Greeting in Instrument Serif */}
              <div className="space-y-1">
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6C9CF5]">
                    Quantitative Terminal
                  </span>
                  <DataTag
                    type="simulated"
                    label={isDemo ? 'Simulated Demo Portfolio' : 'Simulated Virtual Portfolio'}
                  />
                </div>
                <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#F2F5FB] tracking-tight leading-[1.12]">
                  {isDemo ? 'Demo portfolio,' : 'Your portfolio,'}{' '}
                  <span className="italic text-[#d4ff24]">in focus</span>.
                </h2>
              </div>

              {/* Hero Value in Instrument Serif */}
              <div className="pt-2 flex items-baseline gap-4 flex-wrap">
                <span className="font-serif text-4xl sm:text-5xl lg:text-6xl font-normal text-[#F2F5FB] tabular-nums tracking-tight">
                  {formatINR(animatedPortfolioValue)}
                </span>

                <div
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-mono font-medium tabular-nums ${
                    metrics.dayChangeAmount >= 0
                      ? 'bg-[#d4ff24]/12 text-[#d4ff24] border border-[#d4ff24]/25'
                      : 'bg-[#FF5C70]/12 text-[#FF5C70] border border-[#FF5C70]/25'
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
                  <span className="text-[#A3ADC2] font-normal ml-0.5">today</span>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#A3ADC2] leading-relaxed max-w-xl font-sans">
                {isDemo
                  ? 'Simulated Demo Mode balance preloaded with sample NSE trades. Register an account to manage your own private virtual portfolio.'
                  : 'Aggregated virtual balance across liquid simulated cash and active large-cap holdings.'}
              </p>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 shrink-0 lg:min-w-[360px]">
              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#6B7690]">
                  Cash Available
                </div>
                <div className="font-mono text-sm sm:text-base font-semibold text-[#F2F5FB] tabular-nums mt-1">
                  {formatINR(metrics.cash)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#6B7690]">
                  Invested Capital
                </div>
                <div className="font-mono text-sm sm:text-base font-semibold text-[#F2F5FB] tabular-nums mt-1">
                  {formatINR(metrics.investedAmount)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] col-span-2 sm:col-span-1">
                <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#6B7690]">
                  Unrealized P&amp;L
                </div>
                <div
                  className={`font-mono text-sm sm:text-base font-semibold tabular-nums mt-1 ${
                    metrics.totalPnL >= 0 ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
                  }`}
                >
                  {formatINR(metrics.totalPnL)}
                </div>
              </div>
            </div>
          </div>

          {/* Empty State Call to Action when zero holdings */}
          {!metrics.hasHoldings && !metrics.hasTransactions && (
            <div className="mt-8 pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#1558c9]/18 border border-[#3C7BEA]/30 flex items-center justify-center text-[#6C9CF5] shrink-0">
                  <Wallet className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <p className="text-xs text-[#A3ADC2] leading-relaxed">
                  Test your market thesis with <strong className="text-[#F2F5FB]">₹10,00,000</strong>{' '}
                  virtual capital at delayed NSE snapshot prices.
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
      ) : (
        <section className="glass-hero p-6 md:p-8 lg:p-10 relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 relative z-10">
            <div className="space-y-3.5 max-w-2xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6C9CF5]">
                  INVESTRA AI · Market Intelligence Terminal
                </span>
                <DataTag type="snapshot" />
              </div>

              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#F2F5FB] tracking-tight leading-[1.12]">
                Indian equities, <span className="italic text-[#d4ff24]">distilled</span>.
              </h2>

              <p className="text-xs sm:text-sm text-[#A3ADC2] leading-relaxed max-w-xl font-sans">
                Explore live NSE benchmark indices, multi-stock analytics, and rule-based sentiment below. Sign in or create a free account to unlock your ₹10,00,000 virtual Paper Trading portfolio, personal Watchlist, and Trade Journal.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 lg:min-w-[230px]">
              <Link
                to="/signup"
                className="h-11 px-5 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-[0_2px_14px_rgba(212,255,36,0.22)] transition-all"
              >
                <span>Create Account</span>
                <ChevronRight className="w-4 h-4" strokeWidth={2} />
              </Link>

              <Link
                to="/login"
                className="h-11 px-5 rounded-xl glass-2 hover:border-[#3C7BEA]/55 text-[#F2F5FB] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all"
              >
                <span>Sign In</span>
              </Link>

              <button
                type="button"
                onClick={() => enterDemoMode()}
                className="h-9 px-4 rounded-xl bg-[#F5B84B]/12 hover:bg-[#F5B84B]/20 border border-[#F5B84B]/35 text-[#F5B84B] hover:text-[#F2F5FB] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all"
              >
                <span>Or try Simulated Demo Mode</span>
              </button>
            </div>
          </div>

          <div className="mt-7 pt-5 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-[#A3ADC2]">
              Want to place a virtual Buy / Sell order right away?
            </span>
            <button
              type="button"
              onClick={() =>
                openLoginPrompt({
                  featureName: 'Paper Trading',
                  redirectTo: '/trading',
                })
              }
              className="text-xs font-semibold text-[#6C9CF5] hover:text-[#F2F5FB] inline-flex items-center gap-1 transition-colors self-start sm:self-auto"
            >
              <TrendingUp className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Open Paper Trading Simulator →</span>
            </button>
          </div>
        </section>
      )}

      {/* ACTIVE HOLDINGS STRIP (Only shown when logged in / demo and user has holdings) */}
      {hasAccess && metrics.hasHoldings && (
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
                  className="p-3.5 rounded-xl bg-white/[0.025] hover:bg-white/[0.05] border border-white/[0.06] hover:border-[#3C7BEA]/45 transition-all group block"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono font-semibold text-sm text-[#F2F5FB] group-hover:text-[#6C9CF5] transition-colors">
                      {h.symbol}
                    </span>
                    <span className="font-mono text-[10px] text-[#6B7690]">
                      {h.qty} sh
                    </span>
                  </div>

                  <div className="text-xs text-[#A3ADC2] truncate mb-2.5 font-sans">
                    {h.stockName}
                  </div>

                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-[#6B7690] font-mono text-[11px]">Value</span>
                    <span className="font-mono font-medium text-[#F2F5FB] tabular-nums">
                      {formatINR(h.value)}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between text-xs mt-1">
                    <span className="text-[#6B7690] font-mono text-[11px]">P&L</span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isPos ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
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
                    <span className="text-xs font-mono font-medium text-[#F2F5FB] tracking-tight">
                      {idx.name}
                    </span>
                  </div>

                  <div className="font-mono text-xl sm:text-2xl font-normal text-[#F2F5FB] tabular-nums">
                    {idx.value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>

                  <div className="flex items-center gap-1.5 mt-1.5 text-xs font-mono tabular-nums">
                    <span
                      className={`flex items-center gap-0.5 ${
                        isPos ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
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
                  <span className="text-[10px] font-mono text-[#6B7690]">Session Close</span>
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
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#F2F5FB] tracking-tight">
                  {activeTrajectoryMode === 'benchmark'
                    ? 'NIFTY 50 Benchmark Trajectory'
                    : 'Portfolio Valuation Trajectory'}
                </h3>
                <DataTag
                  type={activeTrajectoryMode === 'benchmark' ? 'snapshot' : 'simulated'}
                  label={
                    activeTrajectoryMode === 'mtm'
                      ? '30D Holdings MTM'
                      : activeTrajectoryMode === 'ledger'
                        ? 'Simulated trades'
                        : '30D NSE Closes'
                  }
                />
              </div>
              <p className="text-xs text-[#A3ADC2] font-sans">
                {activeTrajectoryMode === 'mtm'
                  ? '30-day mark-to-market valuation of your current holdings + cash across historical NSE closes'
                  : activeTrajectoryMode === 'ledger'
                    ? 'Sequential net asset value recorded after each paper trade'
                    : 'Portfolio is 100% liquid cash (₹10,00,000) · Showing real 30-day NIFTY 50 closes until you place a trade'}
              </p>
            </div>

            {(metrics.hasHoldings || hasRealSnapshots) && (
              <div className="flex items-center p-0.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-[11px] font-mono shrink-0">
                {metrics.hasHoldings && (
                  <button
                    type="button"
                    onClick={() => setTrajectoryView('mtm')}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      activeTrajectoryMode === 'mtm'
                        ? 'bg-[#1558c9]/25 text-[#F2F5FB] border border-[#3C7BEA]/35'
                        : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                    }`}
                  >
                    30D MTM
                  </button>
                )}
                {hasRealSnapshots && (
                  <button
                    type="button"
                    onClick={() => setTrajectoryView('ledger')}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      activeTrajectoryMode === 'ledger'
                        ? 'bg-[#1558c9]/25 text-[#F2F5FB] border border-[#3C7BEA]/35'
                        : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                    }`}
                  >
                    Ledger
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTrajectoryView('benchmark')}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    activeTrajectoryMode === 'benchmark'
                      ? 'bg-[#1558c9]/25 text-[#F2F5FB] border border-[#3C7BEA]/35'
                      : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                  }`}
                >
                  NIFTY 50
                </button>
              </div>
            )}
          </div>

          <div className="w-full h-72 sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartSeries}
                margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="navGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1558c9" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#1558c9" stopOpacity={0.0} />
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
                  tick={{ fill: '#6B7690', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  dy={6}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#6B7690', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(val) =>
                    activeTrajectoryMode === 'benchmark'
                      ? Math.round(val).toLocaleString('en-IN')
                      : compactNumber(val)
                  }
                  domain={['auto', 'auto']}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#3C7BEA"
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
              <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#F2F5FB] flex items-center gap-2">
                <PieIcon className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.5} />
                {activeSectorView === 'portfolio' ? 'Portfolio Mix' : 'Universe Mix'}
              </h3>
              <div className="flex items-center p-0.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-[10px] font-mono">
                <button
                  type="button"
                  onClick={() => setSectorView('portfolio')}
                  className={`px-2 py-0.5 rounded-lg transition-colors ${
                    activeSectorView === 'portfolio'
                      ? 'bg-[#1558c9]/25 text-[#F2F5FB] border border-[#3C7BEA]/35'
                      : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                  }`}
                >
                  Portfolio
                </button>
                <button
                  type="button"
                  onClick={() => setSectorView('universe')}
                  className={`px-2 py-0.5 rounded-lg transition-colors ${
                    activeSectorView === 'universe'
                      ? 'bg-[#1558c9]/25 text-[#F2F5FB] border border-[#3C7BEA]/35'
                      : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                  }`}
                >
                  NSE 16
                </button>
              </div>
            </div>
            <p className="text-xs text-[#A3ADC2] mb-3">
              {activeSectorView === 'portfolio'
                ? 'Your simulated capital allocation across sectors & cash'
                : 'Sector distribution of the 16 covered NSE large-caps'}
            </p>

            <div className="w-full h-48 flex items-center justify-center relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<CustomPieTooltip />} />
                  <Pie
                    data={sectorData}
                    dataKey="metricValue"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={78}
                    paddingAngle={3}
                    stroke="#030407"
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
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#6B7690]">
                  {activeSectorView === 'portfolio' ? 'Positions' : 'Equities'}
                </span>
                <span className="font-serif text-2xl font-normal text-[#F2F5FB]">
                  {activeSectorView === 'portfolio' ? metrics.holdings.length : STOCKS.length}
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
                  <span className="text-[#A3ADC2] truncate text-xs font-sans">{sec.name}</span>
                </div>
                <span className="font-mono text-xs text-[#F2F5FB] tabular-nums">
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
        className="p-6 md:p-8 border-l-2 border-l-[#3C7BEA] relative overflow-hidden"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6C9CF5]">
                Market Mood &amp; Lexicon Radar
              </span>
              <DataTag type="rule-based" label="Rule-based lexicon insight" />
            </div>

            {/* Serif Quote */}
            <h4 className="font-serif text-xl sm:text-2xl lg:text-3xl font-normal text-[#F2F5FB] tracking-tight leading-snug">
              &ldquo;Market mood {sentimentTeaser.mood.label.toLowerCase()}: {sentimentTeaser.topStock?.symbol} leads sentiment, while {sentimentTeaser.bottomStock?.symbol} faces headwinds.&rdquo;
            </h4>

            <p className="text-xs sm:text-sm text-[#A3ADC2] leading-relaxed font-sans">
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
                  <div className="w-7 h-7 rounded-lg bg-[#d4ff24]/12 border border-[#d4ff24]/25 flex items-center justify-center text-[#d4ff24] shrink-0">
                    <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium text-sm text-[#F2F5FB] group-hover:text-[#6C9CF5] transition-colors">
                        {stock.symbol}
                      </span>
                      <span className="text-[11px] text-[#6B7690] font-sans">
                        {stock.sector}
                      </span>
                    </div>
                    <p className="text-xs text-[#A3ADC2] truncate">{stock.name}</p>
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
                    <div className="font-mono text-xs sm:text-sm font-medium text-[#F2F5FB] tabular-nums">
                      {formatINR(stock.price, true)}
                    </div>
                    <div className="font-mono text-xs text-[#d4ff24] tabular-nums">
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
                  <div className="w-7 h-7 rounded-lg bg-[#FF5C70]/10 border border-[#FF5C70]/20 flex items-center justify-center text-[#FF5C70] shrink-0">
                    <ArrowDownRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium text-sm text-[#F2F5FB] group-hover:text-[#FF5C70] transition-colors">
                        {stock.symbol}
                      </span>
                      <span className="text-[11px] text-[#6B7690] font-sans">
                        {stock.sector}
                      </span>
                    </div>
                    <p className="text-xs text-[#A3ADC2] truncate">{stock.name}</p>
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
                    <div className="font-mono text-xs sm:text-sm font-medium text-[#F2F5FB] tabular-nums">
                      {formatINR(stock.price, true)}
                    </div>
                    <div className="font-mono text-xs text-[#FF5C70] tabular-nums">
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
                  className="p-5 flex flex-col justify-between h-full group-hover:border-[#3C7BEA]/45"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono font-semibold text-base text-[#F2F5FB] group-hover:text-[#6C9CF5] transition-colors">
                        {stock.symbol}
                      </span>
                      <span className="font-mono text-[11px] text-[#6B7690]">
                        {stock.sector}
                      </span>
                    </div>

                    <p className="text-xs text-[#A3ADC2] truncate mb-4 font-sans">
                      {stock.name}
                    </p>

                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-lg font-medium text-[#F2F5FB] tabular-nums">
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

                  <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between">
                    <span className="text-[10px] font-mono text-[#6B7690]">90D Closes</span>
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
            <div className="w-9 h-9 rounded-xl bg-[#1558c9]/18 border border-[#3C7BEA]/30 flex items-center justify-center text-[#6C9CF5] shrink-0">
              <Users className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-sans font-medium text-sm sm:text-base text-[#F2F5FB]">
                  Finfluencer Public Tracker
                </h4>
                <DataTag type="sample" label="User-entered · Snapshot evaluated" />
              </div>
              <p className="text-xs text-[#A3ADC2] mt-0.5 leading-relaxed">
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
      <div className="py-4 border-t border-white/[0.04] text-center text-[11px] font-mono text-[#6B7690]">
        Market data: delayed snapshot · News & demo data: sample fixtures · Not financial advice
      </div>
    </div>
  );
}

export default Dashboard;
