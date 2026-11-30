import React from 'react';
import { Database, Clock, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { Button } from './Button.jsx';
import { snapshotMeta, isSnapshotAvailable } from '../../data/snapshotLoader.js';
import { formatIST } from '../../lib/format.js';

export function DataStatusModal({ isOpen, onClose }) {
  const isAvailable = isSnapshotAvailable;
  const meta = snapshotMeta;
  const stockCount = meta.stockCount ?? (isAvailable ? 16 : 0);
  const indexCount = meta.indexCount ?? (isAvailable ? 4 : 0);
  const failedList = Array.isArray(meta.failed) ? meta.failed : [];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Market Data Snapshot Status">
      <div className="space-y-4 text-xs">
        {/* Status banner */}
        <div
          className={`p-3.5 rounded-xl border flex items-start gap-3 ${
            isAvailable
              ? 'bg-[#00F2FE]/10 border-[#00F2FE]/30 text-[#00F2FE]'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
          }`}
        >
          {isAvailable ? (
            <CheckCircle2 className="w-5 h-5 text-[#00F2FE] shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <div className="font-semibold text-sm">
              {isAvailable
                ? 'Real NSE Market Snapshot Active'
                : 'Simulated Fallback Dataset Active'}
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              {isAvailable
                ? 'Prices and 90-day closing histories are sourced from Yahoo Finance through an offline build-time snapshot. Data is delayed / end-of-day, never live.'
                : 'Snapshot file is missing or failed to load. The platform has automatically engaged deterministic simulated fallback data.'}
            </p>
          </div>
        </div>

        {/* Details Table */}
        <div className="rounded-xl border border-white/10 bg-[#0B0C10] divide-y divide-white/[0.06]">
          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-2">
              <Database className="w-4 h-4 text-[#00F2FE]" />
              Source Provider
            </span>
            <span className="font-medium text-slate-200">
              {meta.source || 'Yahoo Finance (unofficial)'}
            </span>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-400 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#00F2FE]" />
              Fetched Timestamp
            </span>
            <span className="font-medium text-white tabular-nums">
              {formatIST(meta.fetchedAt)}
            </span>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-400">Data Nature</span>
            <span className="font-medium text-[#00F2FE]">
              {meta.dataNature || 'delayed / end-of-day snapshot'}
            </span>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-400">Stocks Coverage</span>
            <span className="font-semibold text-slate-200">
              {stockCount} / 16 symbols loaded
            </span>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-400">Indices Coverage</span>
            <span className="font-semibold text-slate-200">
              {indexCount} / 4 indices loaded
            </span>
          </div>

          <div className="p-3 flex items-center justify-between">
            <span className="text-slate-400">Failed Symbols</span>
            <span
              className={`font-medium ${
                failedList.length === 0 ? 'text-[#00F5A0]' : 'text-[#FF3366]'
              }`}
            >
              {failedList.length === 0 ? 'None (0)' : failedList.join(', ')}
            </span>
          </div>

          {meta.replaced?.TATAMOTORS && (
            <div className="p-3 text-[11px] text-slate-400 space-y-1">
              <div className="font-semibold text-slate-300">Symbol Adaptations:</div>
              <p>
                <code className="text-[#00F5A0]">TATAMOTORS</code> mapped to{' '}
                <code className="text-[#00F5A0]">TMCV.NS</code> on NSE due to
                corporate demerger.
              </p>
            </div>
          )}
        </div>

        {/* How to refresh instructions */}
        <div className="p-3.5 rounded-xl border border-white/10 bg-[#0E0F14] space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00F2FE]">
            <RefreshCw className="w-3.5 h-3.5" />
            How to Refresh Market Data
          </div>
          <p className="text-slate-300 text-[11px] leading-relaxed">
            Because this application uses build-time snapshots with no runtime API
            calls, run the following terminal command in your workspace and restart Vite:
          </p>
          <div className="px-3 py-2 rounded-lg bg-[#050507] border border-white/10 font-mono text-[11px] text-[#00F2FE] select-all">
            npm run fetch-data
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default DataStatusModal;
