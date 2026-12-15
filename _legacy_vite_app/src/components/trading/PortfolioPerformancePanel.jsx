/**
 * Portfolio Performance & Intraday Chart Panel (`src/components/trading/PortfolioPerformancePanel.jsx`)
 *
 * Combines:
 *   - Timeframe controls: 1D | 1W | 1M | 3M | 1Y | ALL
 *   - On 1D:
 *       * Primary view: Selected Stock Intraday OHLC Candlestick Chart (1m / 5m / 15m, 09:15–15:30 IST)
 *       * Companion toggle: Today's Intraday Portfolio Value Curve (session baseline vs live value)
 *   - On 1W, 1M, 3M, 1Y, ALL:
 *       * Day-wise Daily Portfolio Performance Chart (Area + daily return tooltip showing
 *         Date, Portfolio Value, Daily Return ₹/%, and Cumulative Return ₹/%)
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { CandlestickChart, TrendingUp, Calendar } from 'lucide-react';
import Card from '../ui/Card.jsx';
import IntradayCandlestickChart from './IntradayCandlestickChart.jsx';
import {
  ALLOWED_TIMEFRAMES,
  fetchIntradayCandles,
  fetchPortfolioPerformance,
} from '../../utils/intradayEngine.js';
import { formatINR, formatPercent } from '../../utils/format.js';

function PortfolioCurveTooltip({ active, payload, isIntraday }) {
  if (!active || !payload || !payload.length) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  const returnAmt = isIntraday ? pt.dayPnl : pt.dailyReturn;
  const returnPct = isIntraday ? pt.dayPnlPercent : pt.dailyReturnPercent;
  const isPos = (returnAmt ?? 0) >= 0;

  return (
    <div className="glass-3 border border-white/[0.12] px-3.5 py-2.5 rounded-xl shadow-[0_14px_36px_rgba(0,0,0,0.78)] text-xs min-w-[215px]">
      <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-white/[0.08] font-mono text-[11px]">
        <span className="font-semibold text-[#F2F5FB]">
          {isIntraday ? `${pt.timeIst} IST` : pt.label}
        </span>
        {!isIntraday && pt.date && <span className="text-[10px] text-[#8A94AB]">{pt.date}</span>}
      </div>

      <div className="space-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="text-[#8A94AB]">Portfolio Value</span>
          <span className="font-semibold text-[#F2F5FB]">{formatINR(pt.portfolioValue, true)}</span>
        </div>

        <div className="flex justify-between gap-4">
          <span className="text-[#8A94AB]">{isIntraday ? 'Session P&L' : 'Daily Return'}</span>
          <span className={`font-medium ${isPos ? 'text-[#22C55E]' : 'text-[#FF5C70]'}`}>
            {isPos ? '+' : ''}
            {formatINR(returnAmt, true)} ({formatPercent(returnPct)})
          </span>
        </div>

        {!isIntraday && typeof pt.cumulativeReturn === 'number' && (
          <div className="flex justify-between gap-4">
            <span className="text-[#8A94AB]">Period Return</span>
            <span
              className={
                pt.cumulativeReturn >= 0 ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
              }
            >
              {pt.cumulativeReturn >= 0 ? '+' : ''}
              {formatINR(pt.cumulativeReturn, true)} ({formatPercent(pt.cumulativeReturnPercent)})
            </span>
          </div>
        )}

        <div className="pt-1 mt-1 border-t border-white/[0.06] flex justify-between gap-4 text-[10px] text-[#8A94AB]">
          <span>Holdings: {formatINR(pt.holdingsValue)}</span>
          <span>Cash: {formatINR(pt.cash)}</span>
        </div>
      </div>
    </div>
  );
}

export function PortfolioPerformancePanel({
  selectedSymbol,
  portfolio,
  metrics,
  isAuthenticated,
  marketVersion,
}) {
  const [timeframe, setTimeframe] = useState('1D'); // '1D' | '1W' | '1M' | '3M' | '1Y' | 'ALL'
  const [interval, setInterval] = useState('5m'); // '1m' | '5m' | '15m'
  const [intradayView, setIntradayView] = useState('candles'); // 'candles' | 'portfolio'
  const [dataModePreference, setDataModePreference] = useState('live'); // 'live' | 'simulated'
  const [refreshTick, setRefreshTick] = useState(0);

  const [candleState, setCandleState] = useState({ key: '', data: null });
  const [perfState, setPerfState] = useState({ key: '', data: null });

  const candleRequestKey = `${selectedSymbol}:${interval}:${dataModePreference}:${marketVersion}:${refreshTick}`;
  const candleData = candleState.data;
  const candleLoading = timeframe === '1D' && candleState.key !== candleRequestKey;

  const perfRequestKey = `${timeframe}:${interval}:${portfolio?.cash}:${portfolio?.holdings?.length}:${portfolio?.transactions?.length}:${isAuthenticated}:${marketVersion}`;
  const perfData = perfState.data;
  const perfLoading = perfState.key !== perfRequestKey;

  // Auto-refresh current-day intraday candles every 30s while on 1D live view (pauses when tab hidden)
  useEffect(() => {
    if (timeframe !== '1D' || dataModePreference !== 'live') return undefined;
    const timer = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        setRefreshTick((t) => t + 1);
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [timeframe, dataModePreference]);

  // Fetch selected stock's current-day intraday OHLCV candles when in 1D mode
  useEffect(() => {
    if (timeframe !== '1D') return undefined;
    const controller = new AbortController();
    let cancelled = false;

    fetchIntradayCandles(selectedSymbol, interval, {
      mode: dataModePreference,
      refresh: refreshTick > 0,
      signal: controller.signal,
    }).then((res) => {
      if (!cancelled && res) {
        setCandleState({ key: candleRequestKey, data: res });
      }
    });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [selectedSymbol, interval, timeframe, dataModePreference, refreshTick, candleRequestKey]);

  // Fetch portfolio performance series (1D intraday curve OR 1W/1M/3M/1Y/ALL daily returns)
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    fetchPortfolioPerformance(portfolio, timeframe, interval, isAuthenticated, controller.signal).then(
      (res) => {
        if (!cancelled && res) {
          setPerfState({ key: perfRequestKey, data: res });
        }
      }
    );

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [portfolio, timeframe, interval, isAuthenticated, perfRequestKey]);

  const perfPoints = useMemo(() => perfData?.points || [], [perfData]);

  const perfYDomain = useMemo(() => {
    if (!perfPoints.length) return ['auto', 'auto'];
    let min = Infinity;
    let max = -Infinity;
    for (const p of perfPoints) {
      if (p.portfolioValue < min) min = p.portfolioValue;
      if (p.portfolioValue > max) max = p.portfolioValue;
    }
    const pad = Math.max((max - min) * 0.18, max * 0.0025, 100);
    return [Math.floor(min - pad), Math.ceil(max + pad)];
  }, [perfPoints]);

  const isPeriodPos = (perfData?.periodReturn ?? 0) >= 0;
  const strokeColor = isPeriodPos ? '#22C55E' : '#FF5C70';

  return (
    <Card hoverable={false} className="p-5 sm:p-6 space-y-4">
      {/* Top Row: Title + Timeframe Selector (1D, 1W, 1M, 3M, 1Y, ALL) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="font-serif text-lg sm:text-xl text-[#F2F5FB] flex items-center gap-2">
            {timeframe === '1D' && intradayView === 'candles' ? (
              <CandlestickChart className="w-4 h-4 text-[#d4ff24]" strokeWidth={1.6} />
            ) : (
              <TrendingUp className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.6} />
            )}
            {timeframe === '1D'
              ? intradayView === 'candles'
                ? `${selectedSymbol} Intraday Candlestick Chart`
                : 'Intraday Portfolio Performance (1D)'
              : `Daily Portfolio Performance (${timeframe})`}
          </h2>

          {/* Sub-toggle only for 1D: Switch between Stock Candles and Today's Portfolio Curve */}
          {timeframe === '1D' && (
            <div className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.03] border border-white/[0.07] text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setIntradayView('candles')}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  intradayView === 'candles'
                    ? 'bg-[#d4ff24]/15 text-[#d4ff24] border border-[#d4ff24]/30 font-semibold'
                    : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                }`}
              >
                Stock Candles
              </button>
              <button
                type="button"
                onClick={() => setIntradayView('portfolio')}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  intradayView === 'portfolio'
                    ? 'bg-[#1558c9]/25 text-[#F2F5FB] border border-[#3C7BEA]/40 font-semibold'
                    : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                }`}
              >
                Portfolio 1D Curve
              </button>
            </div>
          )}
        </div>

        {/* Timeframe Controls: 1D | 1W | 1M | 3M | 1Y | ALL */}
        <div className="inline-flex items-center p-1 rounded-xl bg-white/[0.03] border border-white/[0.07] font-mono text-xs self-start md:self-auto">
          {ALLOWED_TIMEFRAMES.map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-2.5 py-1 rounded-lg transition-all ${
                timeframe === tf
                  ? 'bg-[#1558c9]/28 text-[#F2F5FB] border border-[#3C7BEA]/45 font-semibold shadow-sm'
                  : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* Main Chart Body */}
      {timeframe === '1D' && intradayView === 'candles' ? (
        <IntradayCandlestickChart
          data={candleData}
          interval={interval}
          onIntervalChange={setInterval}
          dataModePreference={dataModePreference}
          onToggleSimulation={(nextMode) => setDataModePreference(nextMode)}
          onRefresh={() => setRefreshTick((t) => t + 1)}
          loading={candleLoading}
        />
      ) : (
        <div className="space-y-3">
          {/* Period Return Summary Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs font-mono">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
              <div>
                <span className="text-[#8A94AB] mr-1.5">
                  {timeframe === '1D' ? 'Session Baseline:' : `${timeframe} Start:`}
                </span>
                <strong className="text-[#F2F5FB] font-medium">
                  {formatINR(perfData?.baselineValue ?? metrics.sessionStartValue, true)}
                </strong>
              </div>
              <div>
                <span className="text-[#8A94AB] mr-1.5">Current:</span>
                <strong className="text-[#F2F5FB] font-medium">
                  {formatINR(perfData?.currentValue ?? metrics.totalPortfolioValue, true)}
                </strong>
              </div>
              <div>
                <span className="text-[#8A94AB] mr-1.5">
                  {timeframe === '1D' ? 'Session Change:' : `${timeframe} Return:`}
                </span>
                <strong className={isPeriodPos ? 'text-[#22C55E]' : 'text-[#FF5C70]'}>
                  {isPeriodPos ? '+' : ''}
                  {formatINR(perfData?.periodReturn ?? 0, true)} (
                  {formatPercent(perfData?.periodReturnPercent ?? 0)})
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {timeframe === '1D' && (
                <div className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.03] border border-white/[0.07] text-[10px]">
                  {['1m', '5m', '15m'].map((iv) => (
                    <button
                      key={iv}
                      type="button"
                      onClick={() => setInterval(iv)}
                      className={`px-2 py-0.5 rounded transition-all ${
                        interval === iv
                          ? 'bg-[#1558c9]/25 text-[#F2F5FB] font-semibold'
                          : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                      }`}
                    >
                      {iv}
                    </button>
                  ))}
                </div>
              )}
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.1] text-[10px] text-[#A3ADC2]">
                <Calendar className="w-3 h-3 text-[#6C9CF5]" strokeWidth={1.5} />
                {perfData?.dataSourceLabel || 'HISTORICAL · Daily Closes'}
              </span>
            </div>
          </div>

          {!metrics.hasHoldings && (
            <p className="text-[11px] font-mono text-[#8A94AB] px-1">
              Currently 100% in virtual cash ({formatINR(metrics.cash)}). Buy any NSE stock below to track intraday and day-wise portfolio fluctuations.
            </p>
          )}

          <div className="w-full h-[290px] sm:h-[330px]">
            {perfLoading && !perfPoints.length ? (
              <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#8A94AB]">
                Computing {timeframe} portfolio performance...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={perfPoints}
                  margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="portfolioPerfGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={strokeColor} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke="rgba(255,255,255,0.05)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#8A94AB', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                    tickLine={false}
                    minTickGap={28}
                  />

                  <YAxis
                    orientation="right"
                    domain={perfYDomain}
                    tickFormatter={(v) => `₹${(Number(v) / 100000).toFixed(2)}L`}
                    tick={{ fill: '#8A94AB', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                    axisLine={false}
                    tickLine={false}
                    width={66}
                  />

                  <Tooltip
                    content={<PortfolioCurveTooltip isIntraday={timeframe === '1D'} />}
                    cursor={{
                      stroke: 'rgba(108, 156, 245, 0.35)',
                      strokeWidth: 1,
                      strokeDasharray: '3 3',
                    }}
                  />

                  {typeof perfData?.baselineValue === 'number' && (
                    <ReferenceLine
                      y={perfData.baselineValue}
                      stroke="rgba(163, 173, 194, 0.35)"
                      strokeDasharray="4 4"
                    />
                  )}

                  <Area
                    type="monotone"
                    dataKey="portfolioValue"
                    stroke={strokeColor}
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#portfolioPerfGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

export default PortfolioPerformancePanel;
