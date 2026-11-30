import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Plus,
  Search,
  Download,
  Upload,
  Trash2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Shield,
  CheckCircle2,
  Edit2,
  Calendar,
  HelpCircle,
} from 'lucide-react';

import Card from '../ui/Card.jsx';
import StatTile from '../ui/StatTile.jsx';
import {
  getProfiles,
  deleteProfile,
  clearAllProfiles,
  exportProfilesJSON,
  importProfilesJSON,
  getProfileInitials,
  getProfileDisplayName,
  PLATFORMS,
  SEBI_STATUSES,
} from '../../lib/profileStore.js';
import { getEvaluatedCallsByProfileId } from '../../lib/callStore.js';
import { calculateCallStats } from '../../lib/callEvaluator.js';
import { marketDataMeta } from '../../data/stocks.js';

export function ProfilesTab({ onOpenAddModal, onOpenEditModal }) {
  const [profiles, setProfiles] = useState(() => getProfiles());
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [sebiFilter, setSebiFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('name'); // 'name' | 'followers' | 'calls'
  const [isLimitationsOpen, setIsLimitationsOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [isClearAllModalOpen, setIsClearAllModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState(null);
  const [importSuccess, setImportSuccess] = useState(null);

  // Sync with store updates
  useEffect(() => {
    const refreshProfiles = () => setProfiles(getProfiles());
    window.addEventListener('investra_profiles_updated', refreshProfiles);
    window.addEventListener('investra_calls_updated', refreshProfiles);
    return () => {
      window.removeEventListener('investra_profiles_updated', refreshProfiles);
      window.removeEventListener('investra_calls_updated', refreshProfiles);
    };
  }, []);

  // Compute profile stats map (calls, closed, hitRate)
  const profileStatsMap = useMemo(() => {
    const map = new Map();
    for (const p of profiles) {
      const calls = getEvaluatedCallsByProfileId(p.id);
      const stats = calculateCallStats(calls);
      map.set(p.id, {
        totalCalls: stats.totalCalls,
        closedCalls: stats.closedCalls,
        hitRate: stats.hitRate,
        canShowHitRate: stats.canShowHitRate,
      });
    }
    return map;
  }, [profiles]);

  // Overall totals for top tiles
  const totalProfilesCount = profiles.length;
  const overallCalls = useMemo(() => {
    let total = 0;
    let closed = 0;
    profileStatsMap.forEach((s) => {
      total += s.totalCalls;
      closed += s.closedCalls;
    });
    return { total, closed };
  }, [profileStatsMap]);

  // Format as-of date from snapshot
  const snapshotDateFormatted = useMemo(() => {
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

  // Filtered and sorted profiles
  const filteredProfiles = useMemo(() => {
    let list = [...profiles];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((p) => {
        const dName = (p.displayName || '').toLowerCase();
        const notes = (p.notes || '').toLowerCase();
        const spec = (p.specialty || '').toLowerCase();
        return dName.includes(q) || notes.includes(q) || spec.includes(q);
      });
    }

    if (platformFilter !== 'ALL') {
      list = list.filter((p) => p.platform === platformFilter);
    }

    if (sebiFilter !== 'ALL') {
      list = list.filter((p) => p.sebiStatus === sebiFilter);
    }

    list.sort((a, b) => {
      if (sortBy === 'name') {
        const nameA = getProfileDisplayName(a, profiles).toLowerCase();
        const nameB = getProfileDisplayName(b, profiles).toLowerCase();
        return nameA.localeCompare(nameB);
      }
      if (sortBy === 'followers') {
        const fA = a.followers ?? -1;
        const fB = b.followers ?? -1;
        return fB - fA;
      }
      if (sortBy === 'calls') {
        const cA = profileStatsMap.get(a.id)?.totalCalls ?? 0;
        const cB = profileStatsMap.get(b.id)?.totalCalls ?? 0;
        return cB - cA;
      }
      return 0;
    });

    return list;
  }, [profiles, searchQuery, platformFilter, sebiFilter, sortBy, profileStatsMap]);

  const handleDelete = (id) => {
    deleteProfile(id);
    setProfiles(getProfiles());
    setDeleteConfirmId(null);
  };

  const handleClearAll = () => {
    clearAllProfiles();
    setProfiles([]);
    setIsClearAllModalOpen(false);
  };

  const handleExport = () => {
    const jsonStr = exportProfilesJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `investra_profiles_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = () => {
    setImportError(null);
    setImportSuccess(null);
    const res = importProfilesJSON(importJsonText);
    if (!res.ok) {
      setImportError(res.error);
    } else {
      setImportSuccess(`Successfully imported ${res.count} profiles!`);
      setProfiles(getProfiles());
      setTimeout(() => {
        setImportModalOpen(false);
        setImportJsonText('');
        setImportSuccess(null);
      }, 1200);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP SUMMARY TILES */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <StatTile
          label="Tracked Profiles"
          value={String(totalProfilesCount)}
          subtext="Public creator records"
          icon={Users}
        />
        <StatTile
          label="Total Public Calls"
          value={String(overallCalls.total)}
          subtext="Recorded across all profiles"
          icon={Calendar}
        />
        <StatTile
          label="Closed Calls"
          value={String(overallCalls.closed)}
          subtext="Target or stop-loss resolved"
          icon={CheckCircle2}
        />
        <StatTile
          label="Snapshot As-Of"
          value={snapshotDateFormatted}
          subtext="Yahoo Finance NSE Close"
          icon={HelpCircle}
        />
      </div>

      {/* 2. COLLAPSIBLE HOW TO USE & LIMITATIONS CARD */}
      <Card hoverable={false} className="p-4 sm:p-5 border-white/10 bg-[#0E0F14]/80 backdrop-blur-xl">
        <button
          onClick={() => setIsLimitationsOpen(!isLimitationsOpen)}
          className="w-full flex items-center justify-between text-left group"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#2BD48D]/10 border border-[#2BD48D]/25 flex items-center justify-center text-[#2BD48D]">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-bold text-slate-100 group-hover:text-white transition-colors">
                How to use &amp; Platform Limitations
              </span>
              <span className="block text-[11px] text-slate-400">
                User-entered data • Evaluation methodology • No subjective scores
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 text-xs text-[#2BD48D] font-medium">
            <span>{isLimitationsOpen ? 'Hide' : 'Read notice'}</span>
            {isLimitationsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {isLimitationsOpen && (
          <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-3 text-xs text-slate-300 leading-relaxed">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <p>
                  <strong className="text-slate-100">1. Manual Entry from Public Sources:</strong> Every profile and trading call is entered manually by the user from public social profiles (YouTube, X, Telegram). This application does not scrape social networks or perform automated network requests.
                </p>
                <p>
                  <strong className="text-slate-100">2. Unverified by this App:</strong> All follower numbers, SEBI registration claims, and video links reflect public observations as of the recorded dates and remain unverified.
                </p>
                <p>
                  <strong className="text-slate-100">3. Daily Closing-Price Evaluation:</strong> Outcomes are evaluated strictly against daily closing prices in the market data snapshot. Intraday price spikes or brief stop hits are not captured.
                </p>
              </div>
              <div className="space-y-2">
                <p>
                  <strong className="text-slate-100">4. Small Sample Caution &amp; No Subjective Scores:</strong> By design, real people never receive subjective credibility scores, rankings, or judgment tags. Hit rates are hidden until at least 5 calls have closed. Past performance does not predict future outcomes.
                </p>
                <p>
                  <strong className="text-slate-100">5. What a Commercial System Would Require:</strong> A production audit system requires cryptographically timestamped trade calls, millisecond tick-by-tick order book feeds, and official real-time API integrations with SEBI registries.
                </p>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* 3. CONTROLS BAR: SEARCH, FILTERS, EXPORT, IMPORT, ADD */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        {/* Left: Search & Filters */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search profiles or notes..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0E0F14] border border-white/10 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-white/40"
            />
          </div>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#0E0F14] border border-white/10 text-slate-200 text-xs focus:outline-none focus:border-white/40"
          >
            <option value="ALL">All Platforms</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <select
            value={sebiFilter}
            onChange={(e) => setSebiFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#0E0F14] border border-white/10 text-slate-200 text-xs focus:outline-none focus:border-white/40"
          >
            <option value="ALL">All SEBI Statuses</option>
            {SEBI_STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#0E0F14] border border-white/10 text-slate-200 text-xs focus:outline-none focus:border-white/40"
          >
            <option value="name">Sort by Name</option>
            <option value="followers">Sort by Followers</option>
            <option value="calls">Sort by Calls Count</option>
          </select>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 self-end lg:self-auto">
          <button
            onClick={handleExport}
            disabled={profiles.length === 0}
            title="Export Profiles to JSON"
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
            title="Import Profiles from JSON"
            className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[#2BD48D]" />
            <span className="hidden sm:inline">Import</span>
          </button>

          {profiles.length > 0 && (
            <button
              onClick={() => setIsClearAllModalOpen(true)}
              title="Clear all profiles"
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
            <span>Add Profile</span>
          </button>
        </div>
      </div>

      {/* 4. PROFILES LIST OR EMPTY STATE */}
      {filteredProfiles.length === 0 ? (
        <Card hoverable={false} className="p-8 sm:p-12 border-white/10 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#2BD48D]">
            <Users className="w-7 h-7" />
          </div>

          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-lg font-bold font-heading text-slate-100">
              {profiles.length === 0 ? 'No Public Profiles Yet' : 'No Matching Profiles'}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {profiles.length === 0 ? (
                <>
                  Start tracking public market commentary by adding public profiles you follow.
                  <br />
                  <strong className="text-slate-300 block mt-1.5">Rule: Enter only facts visible on public pages.</strong>
                </>
              ) : (
                'Try broadening your search query or reset your platform/status filters.'
              )}
            </p>
          </div>

          {profiles.length === 0 ? (
            <div className="pt-2">
              <button
                onClick={onOpenAddModal}
                className="px-5 py-2.5 rounded-xl bg-white text-black font-extrabold hover:bg-slate-100 text-xs inline-flex items-center gap-2 shadow-[0_2px_14px_rgba(255,255,255,0.35)] transition-all scale-[1.02]"
              >
                <Plus className="w-4 h-4" />
                <span>Add Your First Public Profile</span>
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setSearchQuery('');
                setPlatformFilter('ALL');
                setSebiFilter('ALL');
              }}
              className="text-xs text-[#2BD48D] hover:underline"
            >
              Clear filters
            </button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProfiles.map((p) => {
            const stats = profileStatsMap.get(p.id) || { totalCalls: 0, closedCalls: 0, hitRate: null, canShowHitRate: false };
            const displayName = getProfileDisplayName(p, profiles);
            const initials = getProfileInitials(displayName);

            return (
              <Card
                key={p.id}
                hoverable={true}
                className="p-5 border-white/10 hover:border-white/20 flex flex-col justify-between space-y-4 group transition-all"
              >
                {/* Header: Avatar, Name, Platform, Edit/Delete */}
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-white/15 to-white/5 border border-white/15 flex items-center justify-center font-bold font-mono text-white text-sm shadow-[0_0_12px_rgba(255,255,255,0.1)] shrink-0 transition-transform duration-200 group-hover:scale-105">
                        {initials}
                      </div>
                      <div>
                        <Link
                          to={`/finfluencers/profile/${p.id}`}
                          className="text-sm font-bold text-slate-100 hover:text-[#2BD48D] group-hover:text-white transition-colors flex items-center gap-1.5"
                        >
                          <span>{displayName}</span>
                        </Link>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white/[0.06] text-slate-300 border border-white/10">
                            {p.platform}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {p.specialty}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onOpenEditModal(p)}
                        title="Edit Profile"
                        className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-white/10 transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(p.id)}
                        title="Delete Profile"
                        className="p-1 rounded text-slate-400 hover:text-[#FF3366] hover:bg-white/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Followers Fact */}
                  <div className="mt-3.5 pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs">
                    <span className="text-slate-400">Followers:</span>
                    <span className="font-mono text-slate-200">
                      {p.followers !== null && p.followers !== undefined
                        ? Number(p.followers).toLocaleString('en-IN')
                        : 'Not entered'}
                      {p.followersAsOf && (
                        <span className="text-[10px] text-slate-500 ml-1.5">
                          (as of {p.followersAsOf})
                        </span>
                      )}
                    </span>
                  </div>

                  {/* SEBI Status Chip (Neutral Colours, No Red/Green Judgement) */}
                  <div className="mt-2.5 p-2 rounded-lg bg-black/40 border border-white/[0.08] text-[11px] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">SEBI Status:</span>
                      <span className="px-2 py-0.5 rounded font-mono text-[10px] bg-white/[0.06] text-slate-300 border border-white/10">
                        {p.sebiStatus}
                      </span>
                    </div>

                    {p.sebiCheckedOn && (
                      <p className="text-[10px] text-slate-400">
                        Self-checked by user on {p.sebiCheckedOn}, unverified by this app
                      </p>
                    )}

                    {p.sebiStatus === 'Not found on SEBI search' && (
                      <p className="text-[10px] text-slate-400 italic">
                        Not found does not by itself imply any violation.
                      </p>
                    )}

                    <div className="pt-0.5">
                      <a
                        href="https://www.sebi.gov.in"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-[#2BD48D] hover:underline inline-flex items-center gap-1 font-mono"
                      >
                        <span>Verify registration on SEBI portal</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Footer: Tracked Calls & Hit Rate */}
                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Tracked Calls</span>
                    <span className="font-mono font-bold text-slate-200">
                      {stats.totalCalls} ({stats.closedCalls} closed)
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-slate-400 block text-[10px]">Closed Hit Rate</span>
                    {stats.canShowHitRate ? (
                      <span className="font-mono font-bold text-slate-200">
                        {stats.hitRate}%
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">
                        Not enough closed calls yet
                      </span>
                    )}
                  </div>
                </div>

                {/* External Link & Label */}
                <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-[10px] text-slate-400">
                  <span className="truncate max-w-[200px]" title="User-entered from public sources • unverified by this app">
                    User-entered from public sources • unverified by this app
                  </span>
                  <a
                    href={p.profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#2BD48D] hover:text-white font-medium inline-flex items-center gap-1 shrink-0 ml-2"
                  >
                    <span>Public page</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
          <div className="w-full max-w-sm p-6 rounded-2xl bg-gradient-to-b from-[#14151C] to-[#0A0B0F] border border-[#FF3366]/30 shadow-2xl space-y-4">
            <h4 className="text-base font-bold text-slate-100">Delete Profile?</h4>
            <p className="text-xs text-slate-300">
              Are you sure you want to delete this profile? Associated tracked calls will also be unlinked.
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
                Delete Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Confirmation Modal */}
      {isClearAllModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
          <div className="w-full max-w-sm p-6 rounded-2xl bg-gradient-to-b from-[#14151C] to-[#0A0B0F] border border-[#FF3366]/30 shadow-2xl space-y-4">
            <h4 className="text-base font-bold text-slate-100">Clear All Profiles?</h4>
            <p className="text-xs text-slate-300">
              This will permanently delete all {profiles.length} user-entered profiles from your local browser storage.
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
            <h4 className="text-base font-bold text-slate-100">Import Profiles JSON</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Paste a previously exported profiles JSON array, or an INVESTRA AI research directory envelope ({'{ dataset, creators, profiles }'}). Malformed entries will be safely rejected.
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
              rows={7}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder="Paste JSON array [ { &quot;displayName&quot;: &quot;...&quot;, &quot;profileUrl&quot;: &quot;https://...&quot; } ] or research directory envelope..."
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
