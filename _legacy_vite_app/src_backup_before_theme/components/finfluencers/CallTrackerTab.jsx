import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Plus,
  Search,
  Download,
  Upload,
  Trash2,
  ExternalLink,
  Edit2,
  CheckCircle2,
  Clock,
  Target,
} from 'lucide-react';

import Card from '../ui/Card.jsx';
import StatTile from '../ui/StatTile.jsx';
import {
  deleteCall,
  clearAllCalls,
  exportCallsJSON,
  importCallsJSON,
  getAllEvaluatedCalls,
} from '../../lib/callStore.js';
import { getProfiles, getProfileDisplayName } from '../../lib/profileStore.js';
import { calculateCallStats } from '../../lib/callEvaluator.js';
import { STOCKS, marketDataMeta } from '../../data/stocks.js';
import { formatINR, formatPercent } from '../../lib/format.js';

export function CallTrackerTab({ onOpenAddModal, onOpenEditModal }) {
  const [profiles, setProfiles] = useState(() => getProfiles());
  const [evaluatedCalls, setEvaluatedCalls] = useState(() => getAllEvaluatedCalls(STOCKS));
  const [searchQuery, setSearchQuery] = useState('');
  const [profileFilter, setProfileFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [isClearAllModalOpen, setIsClearAllModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState(null);
  const [importSuccess, setImportSuccess] = useState(null);

  useEffect(() => {
    const refreshData = () => {
      setProfiles(getProfiles());
      setEvaluatedCalls(getAllEvaluatedCalls(STOCKS));
    };
    window.addEventListener('investra_calls_updated', refreshData);
    window.addEventListener('investra_profiles_updated', refreshData);
    return () => {
      window.removeEventListener('investra_calls_updated', refreshData);
      window.removeEventListener('investra_profiles_updated', refreshData);
    };
  }, []);

  const stats = useMemo(() => calculateCallStats(evaluatedCalls), [evaluatedCalls]);

  const filteredCalls = useMemo(() => {
    let list = [...evaluatedCalls];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((c) => {
        const sym = (c.symbol || '').toLowerCase();
        const notes = (c.notes || '').toLowerCase();
        const pName = c.profile ? getProfileDisplayName(c.profile, profiles).toLowerCase() : '';
        return sym.includes(q) || notes.includes(q) || pName.includes(q);
      });
    }

    if (profileFilter !== 'ALL') {
      list = list.filter((c) => c.profileId === profileFilter);
    }

    if (statusFilter !== 'ALL') {
      list = list.filter((c) => c.evaluation?.status === statusFilter);
    }

    if (actionFilter !== 'ALL') {
      list = list.filter((c) => c.action === actionFilter);
    }

    return list;
  }, [evaluatedCalls, searchQuery, profileFilter, statusFilter, actionFilter, profiles]);

  const handleDelete = (id) => {
    deleteCall(id);
    setEvaluatedCalls(getAllEvaluatedCalls(STOCKS));
    setDeleteConfirmId(null);
  };

  const handleClearAll = () => {
    clearAllCalls();
    setEvaluatedCalls([]);
    setIsClearAllModalOpen(false);
  };

  const handleExport = () => {
    const jsonStr = exportCallsJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `investra_calls_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = () => {
    setImportError(null);
    setImportSuccess(null);
    const res = importCallsJSON(importJsonText);
    if (!res.ok) {
      setImportError(res.error);
    } else {
      setImportSuccess(`Successfully imported ${res.count} calls!`);
      setEvaluatedCalls(getAllEvaluatedCalls(STOCKS));
      setTimeout(() => {
        setImportModalOpen(false);
        setImportJsonText('');
        setImportSuccess(null);
      }, 1200);
    }
  };

  const snapshotTimeFormatted = useMemo(() => {
    if (!marketDataMeta?.fetchedAt) return 'Delayed Session Snapshot';
    try {
      const d = new Date(marketDataMeta.fetchedAt);
      return d.toLocaleDateString('en-IN', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return 'Delayed Session Snapshot';
    }
  }, []);

  return (
    <div className="space-y-6">
      {/* 1. TOP STATS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <StatTile
          label="Tracked Calls"
          value={String(stats.totalCalls)}
          subtext={`${stats.evaluableCalls} evaluable vs snapshot`}
          icon={Calendar}
        />
        <StatTile
          label="Closed Calls"
          value={String(stats.closedCalls)}
          subtext={`${stats.targetHits} Target / ${stats.stopLossHits} Stop-loss`}
          icon={CheckCircle2}
        />
        <StatTile
          label="Open Calls"
          value={String(stats.openCalls)}
          subtext="Active in latest snapshot"
          icon={Clock}
        />
        <StatTile
          label="Closed Hit Rate"
          value={stats.canShowHitRate ? `${stats.hitRate}%` : 'Pending'}
          subtext={stats.canShowHitRate ? 'Across all tracked closed calls' : 'Requires at least 5 closed calls'}
          icon={Target}
        />
      </div>

      {/* 2. CONTROLS BAR */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[180px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search symbol or notes..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0E0F14] border border-white/10 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-white/40"
            />
          </div>

          <select
            value={profileFilter}
            onChange={(e) => setProfileFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#0E0F14] border border-white/10 text-slate-200 text-xs focus:outline-none focus:border-white/40"
          >
            <option value="ALL">All Creators</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {getProfileDisplayName(p, profiles)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#0E0F14] border border-white/10 text-slate-200 text-xs focus:outline-none focus:border-white/40"
          >
            <option value="ALL">All Outcomes</option>
            <option value="Target hit">Target hit</option>
            <option value="Stop-loss hit">Stop-loss hit</option>
            <option value="Open">Open</option>
            <option value="Not evaluable">Not evaluable</option>
          </select>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#0E0F14] border border-white/10 text-slate-200 text-xs focus:outline-none focus:border-white/40"
          >
            <option value="ALL">All Actions</option>
            <option value="BUY">BUY</option>
            <option value="SELL">SELL</option>
          </select>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 self-end lg:self-auto">
          <button
            onClick={handleExport}
            disabled={evaluatedCalls.length === 0}
            title="Export Calls to JSON"
            className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-[#2BD48D]" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            onClick={() => {
              setImportModalOpen(true);
              setImportError(null);
              setImportSuccess(null);
            }}
            title="Import Calls from JSON"
            className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[#2BD48D]" />
            <span className="hidden sm:inline">Import</span>
          </button>

          {evaluatedCalls.length > 0 && (
            <button
              onClick={() => setIsClearAllModalOpen(true)}
              title="Clear all calls"
              className="px-2.5 py-1.5 rounded-lg bg-[#FF3366]/10 border border-[#FF3366]/25 text-[#FF3366] hover:bg-[#FF3366]/20 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}

          <button
            onClick={onOpenAddModal}
            className="px-3.5 py-1.5 rounded-lg bg-white text-black font-extrabold hover:bg-slate-100 text-xs flex items-center gap-1.5 shadow-[0_2px_14px_rgba(255,255,255,0.35)] transition-all scale-[1.02]"
          >
            <Plus className="w-4 h-4" />
            <span>Record Call</span>
          </button>
        </div>
      </div>

      {/* 3. CALLS TABLE / LIST */}
      {filteredCalls.length === 0 ? (
        <Card hoverable={false} className="p-8 sm:p-12 border-white/10 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#2BD48D]">
            <Calendar className="w-7 h-7" />
          </div>

          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-lg font-bold font-heading text-slate-100">
              {evaluatedCalls.length === 0 ? 'No Tracked Calls Yet' : 'No Calls Match Filters'}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {evaluatedCalls.length === 0
                ? 'Record public trading calls with entry, target, stop-loss, and a public source URL. Outcomes are automatically evaluated against the market data snapshot.'
                : 'Try adjusting your search criteria or resetting filters.'}
            </p>
          </div>

          {evaluatedCalls.length === 0 ? (
            <div className="pt-2">
              <button
                onClick={onOpenAddModal}
                className="px-5 py-2.5 rounded-xl bg-white text-black font-extrabold hover:bg-slate-100 text-xs inline-flex items-center gap-2 shadow-[0_2px_14px_rgba(255,255,255,0.35)] transition-all scale-[1.02]"
              >
                <Plus className="w-4 h-4" />
                <span>Record Your First Public Call</span>
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setSearchQuery('');
                setProfileFilter('ALL');
                setStatusFilter('ALL');
                setActionFilter('ALL');
              }}
              className="text-xs text-[#2BD48D] hover:underline"
            >
              Clear filters
            </button>
          )}
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0B0C10]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-[#07080B]/90 text-slate-400">
                <th className="py-3 px-3.5 font-semibold">Date</th>
                <th className="py-3 px-3.5 font-semibold">Creator</th>
                <th className="py-3 px-3.5 font-semibold">Symbol</th>
                <th className="py-3 px-3.5 font-semibold">Action</th>
                <th className="py-3 px-3.5 font-semibold text-right">Entry (₹)</th>
                <th className="py-3 px-3.5 font-semibold text-right">Target / SL</th>
                <th className="py-3 px-3.5 font-semibold text-right">Exit / Latest</th>
                <th className="py-3 px-3.5 font-semibold">Status</th>
                <th className="py-3 px-3.5 font-semibold text-right">Return %</th>
                <th className="py-3 px-3.5 font-semibold text-right">Days</th>
                <th className="py-3 px-3.5 font-semibold text-center">Source</th>
                <th className="py-3 px-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-slate-300">
              {filteredCalls.map((c) => {
                const evalData = c.evaluation || {};
                const pName = c.profile ? getProfileDisplayName(c.profile, profiles) : (c.profileId || 'Creator');

                const statusColor = {
                  'Target hit': 'bg-[#00F5A0]/15 text-[#00F5A0] border-[#00F5A0]/30',
                  'Stop-loss hit': 'bg-[#FF3366]/15 text-[#FF3366] border-[#FF3366]/30',
                  'Open': 'bg-[#818CF8]/15 text-[#818CF8] border-[#818CF8]/25',
                  'Not evaluable': 'bg-white/[0.06] text-slate-400 border-white/10',
                }[evalData.status] || 'bg-white/[0.06] text-slate-300 border-white/10';

                return (
                  <tr key={c.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-3 px-3.5 font-mono text-slate-400 whitespace-nowrap">
                      {c.callDate}
                    </td>

                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <Link
                        to={`/finfluencers/profile/${c.profileId}`}
                        className="font-semibold text-slate-200 hover:text-[#2BD48D] hover:underline"
                      >
                        {pName}
                      </Link>
                    </td>

                    <td className="py-3 px-3.5 font-mono font-bold whitespace-nowrap">
                      <Link
                        to={`/discover/${c.symbol}`}
                        className="text-[#2BD48D] hover:underline hover:text-white"
                      >
                        {c.symbol}
                      </Link>
                    </td>

                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider ${
                          c.action === 'BUY'
                            ? 'bg-[#00F5A0]/15 text-[#00F5A0]'
                            : 'bg-[#FF3366]/15 text-[#FF3366]'
                        }`}
                      >
                        {c.action}
                      </span>
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono text-slate-200 whitespace-nowrap">
                      {formatINR(c.entryPrice)}
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono text-slate-400 whitespace-nowrap">
                      <div>T: {formatINR(c.targetPrice)}</div>
                      <div className="text-[10px] text-slate-500">SL: {formatINR(c.stopLossPrice)}</div>
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono text-slate-200 whitespace-nowrap">
                      {evalData.exitPrice !== null && evalData.exitPrice !== undefined
                        ? formatINR(evalData.exitPrice)
                        : '—'}
                    </td>

                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-medium border ${statusColor}`}>
                        {evalData.status || 'Unknown'}
                      </span>
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono font-bold whitespace-nowrap">
                      {typeof evalData.returnPercent === 'number' ? (
                        <span className={evalData.returnPercent >= 0 ? 'text-[#00F5A0]' : 'text-[#FF3366]'}>
                          {formatPercent(evalData.returnPercent)}
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono text-slate-400 whitespace-nowrap">
                      {evalData.holdingDays !== null && evalData.holdingDays !== undefined
                        ? `${evalData.holdingDays}d`
                        : '—'}
                    </td>

                    <td className="py-3 px-3.5 text-center whitespace-nowrap">
                      <a
                        href={c.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open public call URL"
                        className="p-1 rounded text-slate-400 hover:text-[#2BD48D] hover:bg-white/10 inline-flex transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </td>

                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => onOpenEditModal(c)}
                          title="Edit Call"
                          className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-white/10 transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirmId(c.id)}
                          title="Delete Call"
                          className="p-1 rounded text-slate-400 hover:text-[#FF3366] hover:bg-white/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* FOOTNOTE */}
      <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/10 text-center text-xs text-slate-400 leading-relaxed">
        Outcomes use daily closing prices from the market data snapshot (Yahoo Finance, unofficial, delayed as of {snapshotTimeFormatted}). Intraday hits are not captured. User-entered from public sources • unverified by this app.
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
          <div className="w-full max-w-sm p-6 rounded-2xl bg-gradient-to-b from-[#14151C] to-[#0A0B0F] border border-[#FF3366]/30 shadow-2xl space-y-4">
            <h4 className="text-base font-bold text-slate-100">Delete Call?</h4>
            <p className="text-xs text-slate-300">
              Are you sure you want to delete this recorded call? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 border border-white/10 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteConfirmId)}
                className="px-3.5 py-1.5 rounded-lg bg-[#FF3366] text-white text-xs font-bold hover:bg-[#FF3366]/90"
              >
                Delete Call
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Confirmation Modal */}
      {isClearAllModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
          <div className="w-full max-w-sm p-6 rounded-2xl bg-gradient-to-b from-[#14151C] to-[#0A0B0F] border border-[#FF3366]/30 shadow-2xl space-y-4">
            <h4 className="text-base font-bold text-slate-100">Clear All Calls?</h4>
            <p className="text-xs text-slate-300">
              This will permanently delete all {evaluatedCalls.length} recorded calls from your browser storage.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsClearAllModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 border border-white/10 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleClearAll}
                className="px-3.5 py-1.5 rounded-lg bg-[#FF3366] text-white text-xs font-bold hover:bg-[#FF3366]/90"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
          <div className="w-full max-w-md p-6 rounded-2xl bg-gradient-to-b from-[#14151C] to-[#0A0B0F] border border-white/15 shadow-2xl space-y-4">
            <h4 className="text-base font-bold text-slate-100">Import Calls JSON</h4>
            <p className="text-xs text-slate-400">
              Paste a previously exported calls JSON array below. Malformed entries will be safely rejected.
            </p>

            {importError && (
              <div className="p-2.5 rounded-lg bg-[#FF3366]/15 border border-[#FF3366]/30 text-[#FF3366] text-xs">
                {importError}
              </div>
            )}
            {importSuccess && (
              <div className="p-2.5 rounded-lg bg-[#00F5A0]/15 border border-[#00F5A0]/30 text-[#00F5A0] text-xs">
                {importSuccess}
              </div>
            )}

            <textarea
              rows={6}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder="[ { &quot;profileId&quot;: &quot;...&quot;, &quot;symbol&quot;: &quot;RELIANCE&quot;, ... } ]"
              className="w-full p-2.5 rounded-lg bg-[#050507] border border-white/10 text-slate-200 text-xs font-mono focus:outline-none focus:border-white/40"
            />

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setImportModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 border border-white/10 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleImportSubmit}
                disabled={!importJsonText.trim()}
                className="px-4 py-1.5 rounded-lg bg-white text-black text-xs font-extrabold hover:bg-slate-100 disabled:opacity-50 shadow-[0_2px_14px_rgba(255,255,255,0.35)]"
              >
                Validate &amp; Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
