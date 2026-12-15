/**
 * Intraday OHLC Candlestick Chart (`src/components/trading/IntradayCandlestickChart.jsx`)
 *
 * Renders an interactive, responsive CURRENT TRADING DAY NSE intraday OHLC candlestick chart
 * (09:15 AM IST up to the latest available candle):
 *   - Supports 1m, 5m, and 15m candle intervals
 *   - Green candles when Close > Open (#22C55E), Red candles when Close < Open (#FF5C70)
 *   - Displays a visible Market Data Delay & Status Indicator near the chart showing:
 *       * Data Type (REAL-TIME / DELAYED / HISTORICAL / SIMULATED / UNAVAILABLE)
 *       * Market Status (OPEN / CLOSED)
 *       * Dynamic Data Delay in minutes (Current IST Time - Latest Market Data Timestamp)
 *       * Last Updated (exact date & time in IST)
 *       * Latest Available Candle Time (IST)
 *       * Data Provider Name
 *   - Never displays previous-day candles as today's data; shows "Today's market data unavailable"
 *     when current-day data is not yet available (pre-market, weekend, holiday, or provider error).
 */

import React, { useMemo } from 'react';
import {
  ComposedChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { Clock, AlertCircle, RefreshCw, Activity, Radio, FlaskConical } from 'lucide-react';
import { formatINR, formatPercent } from '../../utils/format.js';

const BULLISH_COLOR = '#22C55E';
const BEARISH_COLOR = '#FF5C70';
const NEUTRAL_COLOR = '#94A3B8';

function formatVolume(vol) {
  if (typeof vol !== 'number' || !Number.isFinite(vol)) return '0';
  if (vol >= 1e7) return `${(vol / 1e7).toFixed(2)} Cr`;
  if (vol >= 1e5) return `${(vol / 1e5).toFixed(2)} L`;
  if (vol >= 1e3) return `${(vol / 1e3).toFixed(1)}K`;
  return String(Math.round(vol));
}

function CandlestickShape(props) {
  const { x, y, width, height, payload } = props;
  if (!payload || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width)) {
    return null;
  }

  const { open, high, low, close } = payload;
  if (
    typeof open !== 'number' ||
    typeof high !== 'number' ||
    typeof low !== 'number' ||
    typeof close !== 'number'
  ) {
    return null;
  }

  const isUp = close > open;
  const isDown = close < open;
  const color = isUp ? BULLISH_COLOR : isDown ? BEARISH_COLOR : NEUTRAL_COLOR;

  const safeHeight = Number.isFinite(height) && height > 0 ? height : 0;
  const range = high - low;
  const wickX = x + width / 2;

  let openY = y;
  let closeY = y;
  if (range > 0 && safeHeight > 0) {
    const pxPerUnit = safeHeight / range;
    openY = y + (high - open) * pxPerUnit;
    closeY = y + (high - close) * pxPerUnit;
  }

  const bodyTop = Math.min(openY, closeY);
  const bodyHeight = Math.max(1.5, Math.abs(closeY - openY));
  const candleWidth = Math.max(2, Math.min(13, width * 0.72));
  const bodyX = wickX - candleWidth / 2;

  return (
    <g>
      <line
        x1={wickX}
        y1={y}
        x2={wickX}
        y2={y + Math.max(safeHeight, 1)}
        stroke={color}
        strokeWidth={1.25}
        strokeLinecap="round"
      />
      <rect
        x={bodyX}
        y={bodyTop}
        width={candleWidth}
        height={bodyHeight}
        fill={color}
        stroke={color}
        strokeWidth={0.6}
        rx={1}
      />
    </g>
  );
}

function CandlestickTooltip({ active, payload, sessionDate }) {
  if (!active || !payload || !payload.length) return null;
  const candle = payload[0]?.payload;
  if (!candle) return null;

  const diff = candle.close - candle.open;
  const diffPct = candle.open > 0 ? (diff / candle.open) * 100 : 0;
  const isUp = candle.close >= candle.open;

  return (
    <div className="glass-3 border border-white/[0.12] px-3.5 py-2.5 rounded-xl shadow-[0_14px_36px_rgba(0,0,0,0.78)] text-xs min-w-[205px]">
      <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-white/[0.08]">
        <span className="font-mono text-[11px] font-semibold text-[#F2F5FB]">
          {candle.timeIst}
          {candle.endTimeIst ? `–${candle.endTimeIst}` : ''} IST
        </span>
        <span className="font-mono text-[10px] text-[#8A94AB]">{sessionDate || ''}</span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums">
        <div className="flex justify-between gap-2">
          <span className="text-[#8A94AB]">O</span>
          <span className="text-[#F2F5FB]">{formatINR(candle.open, true)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#8A94AB]">H</span>
          <span className="text-[#22C55E]">{formatINR(candle.high, true)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#8A94AB]">L</span>
          <span className="text-[#FF5C70]">{formatINR(candle.low, true)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[#8A94AB]">C</span>
          <span className={`font-semibold ${isUp ? 'text-[#22C55E]' : 'text-[#FF5C70]'}`}>
            {formatINR(candle.close, true)}
          </span>
        </div>
      </div>

      <div className="mt-2 pt-1.5 border-t border-white/[0.08] flex items-center justify-between font-mono text-[10px]">
        <span className="text-[#8A94AB]">
          Vol: <strong className="text-[#F2F5FB] font-medium">{formatVolume(candle.volume)}</strong>
        </span>
        <span className={isUp ? 'text-[#22C55E]' : 'text-[#FF5C70]'}>
          {diff >= 0 ? '+' : ''}
          {diff.toFixed(2)} ({formatPercent(diffPct)})
        </span>
      </div>
    </div>
  );
}

const DATA_TYPE_STYLES = {
  'REAL-TIME': 'bg-[#22C55E]/15 border-[#22C55E]/35 text-[#22C55E]',
  DELAYED: 'bg-[#3C7BEA]/15 border-[#3C7BEA]/35 text-[#6C9CF5]',
  HISTORICAL: 'bg-[#F5B84B]/12 border-[#F5B84B]/30 text-[#F5B84B]',
  SIMULATED: 'bg-[#A855F7]/15 border-[#A855F7]/35 text-[#C084FC]',
  UNAVAILABLE: 'bg-[#FF5C70]/12 border-[#FF5C70]/30 text-[#FF5C70]',
};

export function IntradayCandlestickChart({
  data,
  interval,
  onIntervalChange,
  dataModePreference = 'live',
  onToggleSimulation,
  onRefresh,
  loading = false,
}) {
  const candles = useMemo(() => {
    if (!data?.candles || !Array.isArray(data.candles)) return [];
    return data.candles.map((c) => ({
      ...c,
      hlRange: [c.low, c.high],
    }));
  }, [data]);

  const { yDomain, volDomain, xTicks } = useMemo(() => {
    if (!candles.length) {
      return { yDomain: ['auto', 'auto'], volDomain: [0, 100], xTicks: [] };
    }
    let minLow = Infinity;
    let maxHigh = -Infinity;
    let maxVol = 0;

    for (const c of candles) {
      if (c.low < minLow) minLow = c.low;
      if (c.high > maxHigh) maxHigh = c.high;
      if (c.volume > maxVol) maxVol = c.volume;
    }

    const span = Math.max(maxHigh - minLow, maxHigh * 0.004);
    const lowBound = Math.max(0, minLow - span * 0.28);
    const highBound = maxHigh + span * 0.08;

    const preferredTicks = ['09:15', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '15:30'];
    const availableTimes = new Set(candles.map((c) => c.timeIst));
    const ticks = preferredTicks.filter((t) => availableTimes.has(t));
    const lastTime = candles[candles.length - 1]?.timeIst;
    if (lastTime && !ticks.includes(lastTime)) {
      ticks.push(lastTime);
    }

    return {
      yDomain: [Math.round(lowBound * 100) / 100, Math.round(highBound * 100) / 100],
      volDomain: [0, Math.max(100, Math.round(maxVol * 5.2))],
      xTicks: ticks,
    };
  }, [candles]);

  const status = data?.marketDataStatus || null;
  const dataType = status?.dataType || data?.dataMode || 'UNAVAILABLE';
  const typeStyle = DATA_TYPE_STYLES[dataType] || DATA_TYPE_STYLES.UNAVAILABLE;
  const isMarketOpen = (status?.marketStatus || data?.marketStatus) === 'OPEN';
  const isPositive = (data?.change ?? 0) >= 0;
  const isUnavailable = data && data.todayDataAvailable === false;

  return (
    <div className="space-y-3">
      {/* Stock Price Header + Interval Selector + Manual Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-sm font-bold text-[#F2F5FB]">
              {data?.symbol || '—'}
            </span>
            <span className="font-mono text-base font-semibold text-[#F2F5FB] tabular-nums">
              {data ? formatINR(data.currentPrice, true) : '—'}
            </span>
            {data && (
              <span
                className={`font-mono text-xs font-medium tabular-nums ${
                  isPositive ? 'text-[#22C55E]' : 'text-[#FF5C70]'
                }`}
              >
                {isPositive ? '+' : ''}
                {Number(data.change ?? 0).toFixed(2)} ({formatPercent(data.changePercent ?? 0)})
              </span>
            )}
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-mono text-[10px] font-semibold tracking-tight ${typeStyle}`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {dataType}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border font-mono text-[10px] font-semibold ${
              isMarketOpen
                ? 'bg-[#22C55E]/12 border-[#22C55E]/30 text-[#22C55E]'
                : 'bg-white/[0.04] border-white/[0.1] text-[#A3ADC2]'
            }`}
          >
            <Radio className="w-3 h-3" strokeWidth={1.8} />
            MARKET {isMarketOpen ? 'OPEN' : 'CLOSED'}
          </span>
        </div>

        {/* Candle Interval Selector (1m | 5m | 15m) + Refresh */}
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#8A94AB]">
            Candle:
          </span>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.03] border border-white/[0.07] font-mono text-[11px]">
            {['1m', '5m', '15m'].map((iv) => (
              <button
                key={iv}
                type="button"
                onClick={() => onIntervalChange(iv)}
                className={`px-2.5 py-1 rounded-md transition-all ${
                  interval === iv
                    ? 'bg-[#1558c9]/25 text-[#F2F5FB] border border-[#3C7BEA]/40 font-semibold'
                    : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                }`}
              >
                {iv}
              </button>
            ))}
          </div>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] text-[11px] font-mono text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors disabled:opacity-50"
              title="Refresh current-day intraday data now"
            >
              <RefreshCw
                className={`w-3 h-3 ${loading ? 'animate-spin text-[#6C9CF5]' : ''}`}
                strokeWidth={1.6}
              />
              <span>Refresh</span>
            </button>
          )}
        </div>
      </div>

      {/* VISIBLE MARKET DATA DELAY & PROVENANCE STATUS INDICATOR */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 p-3 rounded-xl bg-white/[0.025] border border-white/[0.07] font-mono text-[11px]">
        <div className="space-y-0.5">
          <span className="text-[9px] uppercase tracking-wider text-[#6B7690] block">Data Type</span>
          <span className="font-semibold text-[#F2F5FB] block truncate">{dataType}</span>
        </div>

        <div className="space-y-0.5">
          <span className="text-[9px] uppercase tracking-wider text-[#6B7690] block">
            Market Status
          </span>
          <span
            className={`font-semibold block truncate ${
              isMarketOpen ? 'text-[#22C55E]' : 'text-[#A3ADC2]'
            }`}
            title={status?.marketStatusDetail || data?.marketStatusLabel || ''}
          >
            {status?.marketStatus || (isMarketOpen ? 'OPEN' : 'CLOSED')}
          </span>
        </div>

        <div className="space-y-0.5">
          <span className="text-[9px] uppercase tracking-wider text-[#6B7690] block">
            Data Delay
          </span>
          <span
            className="font-semibold text-[#F5B84B] block truncate tabular-nums"
            title="Dynamically calculated: Current IST Time minus Latest Available Market Data Timestamp"
          >
            {status?.dataDelayLabel || 'Delay unknown'}
          </span>
        </div>

        <div className="space-y-0.5">
          <span className="text-[9px] uppercase tracking-wider text-[#6B7690] block">
            Latest Candle
          </span>
          <span className="text-[#F2F5FB] block truncate tabular-nums">
            {status?.latestCandleTimeIst || 'Unavailable'}
          </span>
        </div>

        <div className="space-y-0.5">
          <span className="text-[9px] uppercase tracking-wider text-[#6B7690] block">
            Last Updated (IST)
          </span>
          <span className="text-[#A3ADC2] block truncate tabular-nums">
            {status?.lastUpdatedIst || '—'}
          </span>
        </div>

        <div className="space-y-0.5">
          <span className="text-[9px] uppercase tracking-wider text-[#6B7690] block">
            Data Provider
          </span>
          <span
            className="text-[#6C9CF5] block truncate"
            title={status?.providerName || data?.providerName || 'Yahoo Finance (NSE / NSI)'}
          >
            {status?.providerName || data?.providerName || 'Yahoo Finance (NSE / NSI)'}
          </span>
        </div>
      </div>

      {/* Explicit Banner when Viewing Opt-In Simulated Preview */}
      {dataModePreference === 'simulated' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#A855F7]/10 border border-[#A855F7]/30 text-[11px] font-mono text-[#E9D5FF]">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-3.5 h-3.5 shrink-0 text-[#C084FC]" strokeWidth={1.6} />
            <span>
              <strong>SIMULATED PREVIEW:</strong> Deterministic candles anchored to snapshot prices
              — not actual live NSE exchange data.
            </span>
          </div>
          {onToggleSimulation && (
            <button
              type="button"
              onClick={() => onToggleSimulation('live')}
              className="px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-[#F2F5FB] text-[10px] font-semibold transition-colors"
            >
              Switch to Live Exchange Data
            </button>
          )}
        </div>
      )}

      {/* Session OHLC Strip (only when candles are present) */}
      {!isUnavailable && candles.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#8A94AB] px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.05]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
            <span>
              O{' '}
              <strong className="text-[#F2F5FB] font-medium">
                {typeof data?.open === 'number' ? formatINR(data.open, true) : '—'}
              </strong>
            </span>
            <span>
              H{' '}
              <strong className="text-[#22C55E] font-medium">
                {typeof data?.dayHigh === 'number' ? formatINR(data.dayHigh, true) : '—'}
              </strong>
            </span>
            <span>
              L{' '}
              <strong className="text-[#FF5C70] font-medium">
                {typeof data?.dayLow === 'number' ? formatINR(data.dayLow, true) : '—'}
              </strong>
            </span>
            <span>
              Prev Close{' '}
              <strong className="text-[#A3ADC2] font-medium">
                {typeof data?.prevClose === 'number' ? formatINR(data.prevClose, true) : '—'}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[10px] text-[#6C9CF5]">
            <Clock className="w-3 h-3 shrink-0" strokeWidth={1.5} />
            <span>
              {data?.sessionDate || ''} · {data?.sessionWindow || '09:15–15:30 IST'} ({candles.length}{' '}
              candles)
            </span>
          </div>
        </div>
      )}

      {/* Chart Area OR Explicit "Today's market data unavailable" State */}
      <div className="w-full h-[300px] sm:h-[340px] relative">
        {loading && !data ? (
          <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#8A94AB]">
            Fetching current-day NSE intraday candles ({interval})...
          </div>
        ) : isUnavailable || candles.length === 0 ? (
          <div className="w-full h-full rounded-xl bg-white/[0.02] border border-white/[0.06] flex flex-col items-center justify-center text-center px-6 py-8 space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-[#F5B84B]/12 border border-[#F5B84B]/30 flex items-center justify-center text-[#F5B84B]">
              <AlertCircle className="w-5 h-5" strokeWidth={1.6} />
            </div>

            <div className="space-y-1 max-w-md">
              <h3 className="font-serif text-lg text-[#F2F5FB]">
                Today&apos;s market data unavailable
              </h3>
              <p className="text-xs text-[#A3ADC2] leading-relaxed">
                {data?.unavailableMessage ||
                  "Today's NSE intraday candles are not currently available from Yahoo Finance."}
              </p>
              <p className="text-[11px] font-mono text-[#6B7690] pt-1">
                {status?.marketStatusDetail || data?.marketStatusLabel || 'NSE Session: 09:15–15:30 IST'} ·
                Previous-day candles are intentionally not shown as today&apos;s data.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap justify-center pt-1">
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1558c9]/22 hover:bg-[#1558c9]/32 border border-[#3C7BEA]/40 text-xs font-mono text-[#F2F5FB] transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.6} />
                  Retry Live Fetch
                </button>
              )}
              {onToggleSimulation && (
                <button
                  type="button"
                  onClick={() => onToggleSimulation('simulated')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-mono text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
                >
                  <FlaskConical className="w-3.5 h-3.5 text-[#C084FC]" strokeWidth={1.6} />
                  Preview Deterministic Simulation
                </button>
              )}
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={candles}
              margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
              barCategoryGap={interval === '1m' ? '12%' : '22%'}
            >
              <CartesianGrid
                stroke="rgba(255,255,255,0.05)"
                strokeDasharray="3 3"
                vertical={false}
              />

              <XAxis
                dataKey="timeIst"
                ticks={xTicks.length > 0 ? xTicks : undefined}
                tick={{ fill: '#8A94AB', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                tickLine={false}
                minTickGap={24}
              />

              <YAxis
                yAxisId="price"
                orientation="right"
                domain={yDomain}
                tickFormatter={(val) => `₹${Number(val).toLocaleString('en-IN')}`}
                tick={{ fill: '#8A94AB', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                axisLine={false}
                tickLine={false}
                width={66}
              />

              <YAxis yAxisId="volume" orientation="left" domain={volDomain} hide />

              <Tooltip
                content={<CandlestickTooltip sessionDate={data?.sessionDate} />}
                cursor={{
                  stroke: 'rgba(108, 156, 245, 0.35)',
                  strokeWidth: 1,
                  strokeDasharray: '3 3',
                }}
              />

              {typeof data?.prevClose === 'number' && (
                <ReferenceLine
                  yAxisId="price"
                  y={data.prevClose}
                  stroke="rgba(163, 173, 194, 0.38)"
                  strokeDasharray="4 4"
                />
              )}

              <Bar
                yAxisId="volume"
                dataKey="volume"
                isAnimationActive={false}
                barSize={interval === '1m' ? 2 : interval === '5m' ? 5 : 10}
              >
                {candles.map((c, idx) => (
                  <Cell
                    key={`vol-${idx}`}
                    fill={
                      c.close >= c.open ? 'rgba(34, 197, 94, 0.22)' : 'rgba(255, 92, 112, 0.22)'
                    }
                  />
                ))}
              </Bar>

              <Bar
                yAxisId="price"
                dataKey="hlRange"
                shape={<CandlestickShape />}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Footer Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#6B7690]">
        <div className="flex items-center gap-4 flex-wrap">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#22C55E]" />
            Bullish (Close &gt; Open)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FF5C70]" />
            Bearish (Close &lt; Open)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed border-[#A3ADC2]/60" />
            Prev Close
          </span>
        </div>
        <span className="inline-flex items-center gap-1">
          <Activity className="w-3 h-3 text-[#6C9CF5]" strokeWidth={1.5} />
          Auto-refresh: 30s · Timezone: Asia/Kolkata (IST)
        </span>
      </div>
    </div>
  );
}

export default IntradayCandlestickChart;
