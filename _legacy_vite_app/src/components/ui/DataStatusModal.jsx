import React from 'react';
import { Database, Clock, RefreshCw, CheckCircle2, Calendar } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { Button } from './Button.jsx';
import { snapshotMeta, isSnapshotAvailable } from '../../data/snapshotLoader.js';
import { STOCKS } from '../../data/stocks.js';
import { formatIST } from '../../utils/format.js';
import { useMarketData } from '../../hooks/useMarketData.js';

export function DataStatusModal({ isOpen, onClose }) {
  const liveState = useMarketData();
  const isAvailable = isSnapshotAvailable || liveState.isLive;
  const meta = snapshotMeta;
  const stockCount = meta.stockCount ?? (isAvailable ? 16 : 0);
  const indexCount = meta.indexCount ?? (isAvailable ? 4 : 0);
  const effectiveFetchedAt = liveState.lastUpdatedAt || meta.fetchedAt;

  const sampleHistory = STOCKS?.[0]?.history;
  const latestPoint =
    Array.isArray(sampleHistory) && sampleHistory.length > 0
      ? sampleHistory[sampleHistory.length - 1]
      : null;
  const latestIso = latestPoint?.isoDate || null;

  const fetchedIstDate = effectiveFetchedAt
    ? new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(effectiveFetchedAt))
    : null;

  const marketWasClosedOnFetch = Boolean(latestIso && fetchedIstDate && latestIso !== fetchedIstDate);
  const latestPriceDateFormatted = latestIso
    ? new Date(`${latestIso}T00:00:00Z`).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : 'Unavailable';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Platform Data Provenance & Status">
      <div className="space-y-4 text-xs">
        {/* Status banner */}
        <div className="p-4 rounded-xl border bg-[#1558c9]/15 border-[#3C7BEA]/30 text-[#F2F5FB] flex items-start gap-3">
          <CheckCircle2
            className={`w-5 h-5 shrink-0 mt-0.5 ${liveState.isLive ? 'text-[#d4ff24]' : 'text-[#6C9CF5]'}`}
            strokeWidth={1.5}
          />
          <div className="space-y-1 flex-1">
            <div className="font-semibold text-sm text-[#F2F5FB] font-sans">
              {liveState.isLive
                ? liveState.marketState === 'REGULAR'
                  ? 'Live auto-refresh active (Yahoo Finance)'
                  : 'Auto-refresh active · Market closed / after-hours'
                : isAvailable
                  ? 'Delayed snapshot, not live'
                  : 'Simulated Fallback Dataset Active'}
            </div>
            <p className="text-[#A3ADC2] leading-relaxed text-[11px]">
              {liveState.isLive
                ? 'Quotes auto-refresh every 30 seconds via the local Yahoo Finance proxy. Note: free Yahoo Finance feeds may lag exchange ticks (up to ~15 min on some indices such as BSE SENSEX) and are for educational use, not broker execution.'
                : isAvailable
                  ? 'Equities and index closes are sourced from Yahoo Finance through an offline build-time snapshot. Data is a delayed / end-of-day snapshot, never live streaming.'
                  : 'Snapshot file is missing or failed to load. The platform has engaged deterministic fallback data.'}
            </p>
          </div>
        </div>

        {/* 4 Plain-Language Provenance Tiers */}
        <div className="space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#6B7690]">
            Data Types Explained
          </div>

          <div className="grid grid-cols-1 gap-2">
            {/* 1. Snapshot */}
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-start gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#6C9CF5] mt-1 shrink-0" />
              <div>
                <span className="font-mono text-xs font-semibold text-[#6C9CF5]">Snapshot</span>
                <p className="text-[11px] text-[#A3ADC2] mt-0.5 leading-relaxed">
                  Real daily closing prices &amp; metrics for 16 NSE equities &amp; 4 indices, captured via offline script.
                </p>
              </div>
            </div>

            {/* 2. Sample Data */}
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-start gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#F5B84B] mt-1 shrink-0" />
              <div>
                <span className="font-mono text-xs font-semibold text-[#F5B84B]">Sample Data</span>
                <p className="text-[11px] text-[#A3ADC2] mt-0.5 leading-relaxed">
                  Curated sample financial news headlines and fictional profiles used to demonstrate evaluation workflows.
                </p>
              </div>
            </div>

            {/* 3. Simulated */}
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-start gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#8A94AB] mt-1 shrink-0" />
              <div>
                <span className="font-mono text-xs font-semibold text-[#F2F5FB]">Simulated</span>
                <p className="text-[11px] text-[#A3ADC2] mt-0.5 leading-relaxed">
                  Paper trading sandbox starting with ₹10,00,000 virtual capital. No real orders or funds.
                </p>
              </div>
            </div>

            {/* 4. Rule-Based */}
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-start gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#F5B84B] mt-1 shrink-0" />
              <div>
                <span className="font-mono text-xs font-semibold text-[#F5B84B]">Rule-Based</span>
                <p className="text-[11px] text-[#A3ADC2] mt-0.5 leading-relaxed">
                  Transparent mathematical algorithms (financial lexicon scoring and price threshold checks), not machine learning.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Snapshot Telemetry */}
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] divide-y divide-white/[0.06]">
          <div className="p-3 flex items-center justify-between gap-2">
            <span className="text-[#A3ADC2] flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
              Source Provider
            </span>
            <span className="font-mono text-[#F2F5FB] text-right">
              {liveState.isLive ? liveState.source : meta.source || 'Yahoo Finance (delayed)'}
            </span>
          </div>

          <div className="p-3 flex items-center justify-between gap-2">
            <span className="text-[#A3ADC2] flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-[#F5B84B]" strokeWidth={1.5} />
              {liveState.isLive ? 'Last Updated (IST)' : 'Snapshot Fetched (IST)'}
            </span>
            <span className="font-mono text-[#F2F5FB] text-right">
              {formatIST(effectiveFetchedAt)}
            </span>
          </div>

          <div className="p-3 flex items-center justify-between gap-2">
            <span className="text-[#A3ADC2] flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
              {marketWasClosedOnFetch ? 'Latest Close Date' : 'Latest Price Date'}
            </span>
            <span className="font-mono text-[#F2F5FB] text-right">
              {marketWasClosedOnFetch
                ? `Latest close: ${latestPriceDateFormatted}`
                : latestPriceDateFormatted}
            </span>
          </div>

          <div className="p-3 flex items-center justify-between gap-2">
            <span className="text-[#A3ADC2]">Coverage</span>
            <span className="font-mono text-[#F2F5FB] text-right">
              {stockCount} equities · {indexCount} indices (90 daily closes)
            </span>
          </div>
        </div>

        {/* Refresh Command Box */}
        <div className="p-3 rounded-xl bg-[#030407] border border-white/[0.08] space-y-1.5">
          <div className="flex items-center gap-1.5 font-semibold text-[#F2F5FB] font-mono text-[11px]">
            <RefreshCw className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
            To Refresh Snapshot Locally
          </div>
          <p className="text-[#A3ADC2] text-[11px]">
            Run the backup-and-fetch script in terminal:
          </p>
          <pre className="p-2 rounded-lg bg-[#080B12] text-[#6C9CF5] font-mono text-[11px] overflow-x-auto select-all border border-white/[0.06]">
            npm run refresh-data
          </pre>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <Button
            onClick={() => liveState.refresh({ force: true })}
            variant="primary"
            size="sm"
            disabled={liveState.isRefreshing}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${liveState.isRefreshing ? 'animate-spin' : ''}`} />
            {liveState.isRefreshing ? 'Refreshing...' : 'Refresh Prices Now'}
          </Button>
          <Button onClick={onClose} variant="secondary" size="sm">
            Close Disclosures
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default DataStatusModal;
