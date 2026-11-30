import React from 'react';
import { Database, Clock, RefreshCw, CheckCircle2 } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { Button } from './Button.jsx';
import { snapshotMeta, isSnapshotAvailable } from '../../data/snapshotLoader.js';
import { formatIST } from '../../lib/format.js';

export function DataStatusModal({ isOpen, onClose }) {
  const isAvailable = isSnapshotAvailable;
  const meta = snapshotMeta;
  const stockCount = meta.stockCount ?? (isAvailable ? 16 : 0);
  const indexCount = meta.indexCount ?? (isAvailable ? 4 : 0);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Platform Data Provenance & Status">
      <div className="space-y-4 text-xs">
        {/* Status banner */}
        <div className="p-4 rounded-xl border bg-[#2BD48D]/10 border-[#2BD48D]/25 text-[#EDEFE9] flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#2BD48D] shrink-0 mt-0.5" strokeWidth={1.5} />
          <div className="space-y-1">
            <div className="font-semibold text-sm text-[#EDEFE9] font-sans">
              {isAvailable ? 'NSE Market Data Snapshot Active' : 'Simulated Fallback Dataset Active'}
            </div>
            <p className="text-[#9AA59E] leading-relaxed text-[11px]">
              {isAvailable
                ? 'Equities and index closes are sourced from Yahoo Finance through an offline build-time snapshot. Data is delayed / end-of-day, never live streaming.'
                : 'Snapshot file is missing or failed to load. The platform has engaged deterministic fallback data.'}
            </p>
          </div>
        </div>

        {/* 4 Plain-Language Provenance Tiers */}
        <div className="space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#66726B]">
            Data Types Explained
          </div>

          <div className="grid grid-cols-1 gap-2">
            {/* 1. Snapshot */}
            <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] flex items-start gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#2BD48D] mt-1 shrink-0 shadow-[0_0_6px_rgba(43,212,141,0.5)]" />
              <div>
                <span className="font-mono text-xs font-semibold text-[#EDEFE9]">Snapshot</span>
                <p className="text-[11px] text-[#9AA59E] mt-0.5 leading-relaxed">
                  Real daily closing prices & metrics for 16 NSE equities & 4 indices, captured via offline script.
                </p>
              </div>
            </div>

            {/* 2. Sample Data */}
            <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] flex items-start gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#D6B98A] mt-1 shrink-0 shadow-[0_0_6px_rgba(214,185,138,0.5)]" />
              <div>
                <span className="font-mono text-xs font-semibold text-[#EDEFE9]">Sample Data</span>
                <p className="text-[11px] text-[#9AA59E] mt-0.5 leading-relaxed">
                  Curated sample financial news headlines used to evaluate lexicon sentiment classification.
                </p>
              </div>
            </div>

            {/* 3. Simulated */}
            <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] flex items-start gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#9AA59E] mt-1 shrink-0" />
              <div>
                <span className="font-mono text-xs font-semibold text-[#EDEFE9]">Simulated</span>
                <p className="text-[11px] text-[#9AA59E] mt-0.5 leading-relaxed">
                  Paper trading sandbox starting with ₹10,00,000 virtual capital. No real orders or funds.
                </p>
              </div>
            </div>

            {/* 4. Rule-Based */}
            <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] flex items-start gap-2.5">
              <span className="w-2 h-2 rounded-full bg-[#D6B98A] mt-1 shrink-0 shadow-[0_0_6px_rgba(214,185,138,0.5)]" />
              <div>
                <span className="font-mono text-xs font-semibold text-[#EDEFE9]">Rule-Based</span>
                <p className="text-[11px] text-[#9AA59E] mt-0.5 leading-relaxed">
                  Transparent mathematical algorithms (financial lexicon scoring and price threshold checks), not machine learning.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Snapshot Telemetry */}
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] divide-y divide-white/[0.04]">
          <div className="p-3 flex items-center justify-between">
            <span className="text-[#9AA59E] flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-[#2BD48D]" strokeWidth={1.5} />
              Source Provider
            </span>
            <span className="font-mono text-[#EDEFE9]">
              {meta.source || 'Yahoo Finance (delayed)'}
            </span>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-[#9AA59E] flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-[#D6B98A]" strokeWidth={1.5} />
              Snapshot Timestamp
            </span>
            <span className="font-mono text-[#EDEFE9]">
              {formatIST(meta.fetchedAt)}
            </span>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-[#9AA59E]">Coverage</span>
            <span className="font-mono text-[#EDEFE9]">
              {stockCount} equities · {indexCount} indices (90 daily closes)
            </span>
          </div>
        </div>

        {/* Refresh Command Box */}
        <div className="p-3 rounded-xl bg-[#070C09] border border-white/[0.06] space-y-1.5">
          <div className="flex items-center gap-1.5 font-semibold text-[#EDEFE9] font-mono text-[11px]">
            <RefreshCw className="w-3.5 h-3.5 text-[#2BD48D]" strokeWidth={1.5} />
            To Refresh Snapshot Locally
          </div>
          <p className="text-[#9AA59E] text-[11px]">
            Run the offline ingestion script in terminal:
          </p>
          <pre className="p-2 rounded-lg bg-black/60 text-[#2BD48D] font-mono text-[11px] overflow-x-auto select-all">
            node scripts/fetchMarketData.mjs
          </pre>
        </div>

        <div className="flex justify-end pt-2">
          <Button onClick={onClose} variant="secondary" size="sm">
            Close Disclosures
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default DataStatusModal;
