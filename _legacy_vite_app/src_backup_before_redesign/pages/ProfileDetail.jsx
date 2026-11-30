import React, { useState, useMemo, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Users,
  ChevronLeft,
  Shield,
  ExternalLink,
  Target,
  CheckCircle2,
  Plus,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';

import Card from '../components/ui/Card.jsx';
import StatTile from '../components/ui/StatTile.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { CallModal } from '../components/finfluencers/CallModal.jsx';
import {
  getProfiles,
  getProfileDisplayName,
  getProfileInitials,
} from '../lib/profileStore.js';
import {
  getEvaluatedCallsByProfileId,
  addCall,
} from '../lib/callStore.js';
import { calculateCallStats } from '../lib/callEvaluator.js';
import { STOCKS, marketDataMeta } from '../data/stocks.js';
import { formatINR, formatPercent } from '../lib/format.js';

export function ProfileDetail() {
  const { id } = useParams();
  const [profiles, setProfiles] = useState(() => getProfiles());
  const [calls, setCalls] = useState(() => (id ? getEvaluatedCallsByProfileId(id, STOCKS) : []));
  const [isAddCallModalOpen, setIsAddCallModalOpen] = useState(false);

  // Sync with storage updates
  useEffect(() => {
    const refreshData = () => {
      setProfiles(getProfiles());
      if (id) {
        setCalls(getEvaluatedCallsByProfileId(id, STOCKS));
      }
    };
    window.addEventListener('investra_calls_updated', refreshData);
    window.addEventListener('investra_profiles_updated', refreshData);
    return () => {
      window.removeEventListener('investra_calls_updated', refreshData);
      window.removeEventListener('investra_profiles_updated', refreshData);
    };
  }, [id]);

  const profile = useMemo(() => profiles.find((p) => p.id === id), [profiles, id]);

  const displayName = useMemo(
    () => (profile ? getProfileDisplayName(profile, profiles) : ''),
    [profile, profiles]
  );
  const initials = useMemo(() => getProfileInitials(displayName), [displayName]);

  // Measured stats
  const stats = useMemo(() => calculateCallStats(calls), [calls]);

  // Chart data: return % per call
  const chartData = useMemo(() => {
    return calls
      .filter((c) => c.evaluation?.isEvaluable && typeof c.evaluation?.returnPercent === 'number')
      .map((c, idx) => ({
        index: idx + 1,
        name: `${c.symbol} (${c.callDate})`,
        symbol: c.symbol,
        date: c.callDate,
        returnPercent: c.evaluation.returnPercent,
        status: c.evaluation.status,
        action: c.action,
      }));
  }, [calls]);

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

  // Unknown ID: Friendly not-found state without crashing
  if (!profile) {
    return (
      <div className="space-y-6">
        <EmptyState
          icon={Users}
          title="Creator Profile Not Found"
          description={`No recorded public profile matches identifier "${id}". You can add profiles or view existing ones on the Profiles directory.`}
          actionLabel="← Return to Finfluencers Directory"
          actionTo="/finfluencers?tab=profiles"
          featureTag="Profile Not Found"
        />
      </div>
    );
  }

  const handleSaveCall = (data) => {
    addCall(data);
    setIsAddCallModalOpen(false);
    if (id) {
      setCalls(getEvaluatedCallsByProfileId(id, STOCKS));
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP BREADCRUMB & ACTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          to="/finfluencers?tab=profiles"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Public Profiles Directory</span>
        </Link>

        <button
          onClick={() => setIsAddCallModalOpen(true)}
          className="px-3.5 py-1.5 rounded-xl bg-white text-black font-extrabold hover:bg-slate-100 text-xs flex items-center gap-1.5 shadow-[0_2px_14px_rgba(255,255,255,0.35)] transition-all scale-[1.02] self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add a call for this profile</span>
        </button>
      </div>

      {/* 2. PROFILE FACTS CARD */}
      <Card hoverable={false} className="p-6 border-white/10 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-white/15 to-white/5 border border-white/15 flex items-center justify-center font-bold font-mono text-white text-xl shadow-[0_0_20px_rgba(255,255,255,0.1)] shrink-0">
              {initials}
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-bold font-heading text-slate-100">
                  {displayName}
                </h2>
                {profile.anonymized && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/[0.06] text-slate-400 border border-white/10">
                    Anonymized
                  </span>
                )}
                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-white/[0.06] text-slate-300 border border-white/10">
                  {profile.platform}
                </span>
                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#00F2FE]/10 text-[#00F2FE] border border-[#00F2FE]/25">
                  {profile.specialty}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-400">
                <a
                  href={profile.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#00F2FE] hover:underline hover:text-white inline-flex items-center gap-1"
                >
                  <span>Public Channel / Profile Page</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>

          <div className="text-left md:text-right shrink-0">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-white/[0.06] text-slate-300 border border-white/10 inline-block">
              User-entered from public sources • unverified by this app
            </span>
          </div>
        </div>

        {/* Facts Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-white/[0.08]">
          {/* Followers Fact */}
          <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/10 space-y-1">
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">Audience Followers</span>
            <div className="font-mono text-base font-bold text-slate-100">
              {profile.followers !== null && profile.followers !== undefined
                ? Number(profile.followers).toLocaleString('en-IN')
                : 'Not specified'}
            </div>
            {profile.followersAsOf && (
              <span className="text-[10px] text-slate-500 block">
                As of {profile.followersAsOf}
              </span>
            )}
            {profile.followersSourceNote && (
              <span className="text-[10px] text-slate-400 block italic">
                Note: {profile.followersSourceNote}
              </span>
            )}
          </div>

          {/* SEBI Status Fact */}
          <div className="p-3.5 rounded-xl bg-[#0B0C10] border border-white/10 space-y-1 md:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-400 uppercase font-semibold flex items-center gap-1">
                <Shield className="w-3 h-3 text-[#00F2FE]" />
                SEBI Registration Disclosure
              </span>
              <a
                href="https://www.sebi.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] text-[#00F2FE] hover:underline inline-flex items-center gap-1"
              >
                <span>Verify on SEBI website</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-100">
                {profile.sebiStatus}
              </span>
              {profile.sebiRegNo && (
                <span className="text-xs text-slate-400 font-mono">
                  (Reg No: {profile.sebiRegNo})
                </span>
              )}
            </div>

            {profile.sebiCheckedOn && (
              <p className="text-[11px] text-slate-300">
                Self-checked by user on {profile.sebiCheckedOn}, unverified by this app
              </p>
            )}

            {profile.sebiStatus === 'Not found on SEBI search' && (
              <p className="text-[11px] text-slate-400 italic">
                Notice: Not found does not by itself imply any violation.
              </p>
            )}

            {profile.sebiSourceNote && (
              <p className="text-[10px] text-slate-400">
                Note: {profile.sebiSourceNote}
              </p>
            )}
          </div>
        </div>

        {/* Notes */}
        {profile.notes && (
          <div className="p-3 rounded-xl bg-[#081310] border border-sky-500/10 text-xs text-slate-300">
            <strong className="text-slate-400 block text-[10px] uppercase font-semibold mb-1">
              Public Observation Notes
            </strong>
            <p>{profile.notes}</p>
          </div>
        )}
      </Card>

      {/* 3. MEASURED STATS ROW FROM TRACKED CALLS */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <StatTile
          label="Total Calls"
          value={String(stats.totalCalls)}
          subtext={`${stats.openCalls} currently open`}
          icon={Calendar}
        />
        <StatTile
          label="Closed Calls"
          value={String(stats.closedCalls)}
          subtext={`${stats.targetHits} Target / ${stats.stopLossHits} Stop-loss`}
          icon={CheckCircle2}
        />
        <StatTile
          label="Closed Hit Rate"
          value={stats.canShowHitRate ? `${stats.hitRate}%` : 'Pending'}
          subtext={
            stats.canShowHitRate
              ? `${stats.targetHits} of ${stats.closedCalls} hit target`
              : `Needs ≥ 5 closed (${stats.closedCalls}/5)`
          }
          icon={Target}
        />
        <StatTile
          label="Avg Return"
          value={stats.avgReturn !== null ? formatPercent(stats.avgReturn) : '—'}
          subtext="Closed calls average"
          icon={stats.avgReturn !== null && stats.avgReturn >= 0 ? ArrowUpRight : ArrowDownRight}
        />
        <StatTile
          label="Best Call"
          value={
            stats.bestCall?.evaluation?.returnPercent !== undefined
              ? formatPercent(stats.bestCall.evaluation.returnPercent)
              : '—'
          }
          subtext={stats.bestCall ? `${stats.bestCall.symbol} (${stats.bestCall.callDate})` : 'None'}
          trend="up"
        />
        <StatTile
          label="Worst Call"
          value={
            stats.worstCall?.evaluation?.returnPercent !== undefined
              ? formatPercent(stats.worstCall.evaluation.returnPercent)
              : '—'
          }
          subtext={stats.worstCall ? `${stats.worstCall.symbol} (${stats.worstCall.callDate})` : 'None'}
          trend="down"
        />
      </div>

      {/* 4. PERFORMANCE RECHARTS BAR CHART */}
      {chartData.length > 0 && (
        <Card hoverable={false} className="p-5 sm:p-6 border-white/10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <div>
              <h3 className="text-base font-bold font-heading text-slate-100">
                Tracked Calls Return %
              </h3>
              <p className="text-xs text-slate-400">
                Evaluated against daily closing prices from market snapshot
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#00F5A0] shadow-[0_0_6px_#00F5A0] inline-block" />
                Target Hit
              </span>
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF3366] shadow-[0_0_6px_#FF3366] inline-block" />
                Stop-Loss Hit
              </span>
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-full bg-[#00F2FE] shadow-[0_0_6px_#00F2FE] inline-block" />
                Open
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.08)" vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="#64748B"
                  fontSize={10}
                  tickLine={false}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis
                  stroke="#64748B"
                  fontSize={11}
                  tickLine={false}
                  tickFormatter={(val) => `${val}%`}
                />
                <ReferenceLine y={0} stroke="#334155" />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="p-3 rounded-xl bg-[#0E0F14]/95 backdrop-blur-xl border border-white/15 text-xs space-y-1 shadow-xl">
                          <strong className="text-slate-100 block">{d.symbol} ({d.action})</strong>
                          <span className="text-slate-400 block font-mono text-[10px]">Date: {d.date}</span>
                          <span className="text-slate-300 block">Status: {d.status}</span>
                          <span
                            className={`font-mono font-bold block ${
                              d.returnPercent >= 0 ? 'text-[#00F5A0]' : 'text-[#FF3366]'
                            }`}
                          >
                            Return: {formatPercent(d.returnPercent)}
                          </span>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="returnPercent" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => {
                    let color = '#00F2FE';
                    if (entry.status === 'Target hit') color = '#00F5A0';
                    if (entry.status === 'Stop-loss hit') color = '#FF3366';
                    return <Cell key={`cell-${index}`} fill={color} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* 5. FULL CALLS TABLE */}
      <Card hoverable={false} className="p-5 sm:p-6 border-white/10 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div>
            <h3 className="text-base font-bold font-heading text-slate-100">
              Tracked Calls History ({calls.length})
            </h3>
            <p className="text-xs text-slate-400">
              All public calls recorded for this creator
            </p>
          </div>
          <button
            onClick={() => setIsAddCallModalOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/10 text-xs font-semibold transition-all self-start sm:self-auto"
          >
            + Record New Call
          </button>
        </div>

        {calls.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 space-y-2">
            <p>No trading calls have been recorded for this profile yet.</p>
            <button
              onClick={() => setIsAddCallModalOpen(true)}
              className="text-[#00F2FE] hover:underline font-semibold"
            >
              Add the first call now &rarr;
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0B0C10]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-[#07080B]/90 text-slate-400">
                  <th className="py-2.5 px-3 font-semibold">Date</th>
                  <th className="py-2.5 px-3 font-semibold">Symbol</th>
                  <th className="py-2.5 px-3 font-semibold">Action</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Entry</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Target</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Stop-Loss</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Return %</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Days</th>
                  <th className="py-2.5 px-3 font-semibold text-center">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-slate-300">
                {calls.map((c) => {
                  const evalData = c.evaluation || {};
                  const statusColor = {
                    'Target hit': 'bg-[#00F5A0]/15 text-[#00F5A0] border-[#00F5A0]/30',
                    'Stop-loss hit': 'bg-[#FF3366]/15 text-[#FF3366] border-[#FF3366]/30',
                    'Open': 'bg-[#00F2FE]/15 text-[#00F2FE] border-[#00F2FE]/30',
                    'Not evaluable': 'bg-white/[0.06] text-slate-400 border-white/10',
                  }[evalData.status] || 'bg-white/[0.06] text-slate-300 border-white/10';

                  return (
                    <tr key={c.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="py-2.5 px-3 font-mono text-slate-400 whitespace-nowrap">
                        {c.callDate}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap">
                        <Link
                          to={`/discover/${c.symbol}`}
                          className="text-[#00F2FE] hover:underline hover:text-white"
                        >
                          {c.symbol}
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            c.action === 'BUY'
                              ? 'bg-[#00F5A0]/15 text-[#00F5A0]'
                              : 'bg-[#FF3366]/15 text-[#FF3366]'
                          }`}
                        >
                          {c.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-200 whitespace-nowrap">
                        {formatINR(c.entryPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-300 whitespace-nowrap">
                        {formatINR(c.targetPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-400 whitespace-nowrap">
                        {formatINR(c.stopLossPrice)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-medium border ${statusColor}`}>
                          {evalData.status || 'Unknown'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold whitespace-nowrap">
                        {typeof evalData.returnPercent === 'number' ? (
                          <span className={evalData.returnPercent >= 0 ? 'text-[#00F5A0]' : 'text-[#FF3366]'}>
                            {formatPercent(evalData.returnPercent)}
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-400 whitespace-nowrap">
                        {evalData.holdingDays !== null && evalData.holdingDays !== undefined
                          ? `${evalData.holdingDays}d`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <a
                          href={c.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open public call URL"
                          className="p-1 rounded text-slate-400 hover:text-[#00F2FE] hover:bg-white/10 inline-flex transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="pt-2 text-[11px] text-slate-400 leading-relaxed">
          Outcomes use daily closing prices from the market data snapshot (Yahoo Finance, unofficial, delayed as of {snapshotDateFormatted}). Intraday hits are not captured. User-entered from public sources • unverified by this app.
        </div>
      </Card>

      {/* Add Call Modal preselected for this profile */}
      <CallModal
        isOpen={isAddCallModalOpen}
        onClose={() => setIsAddCallModalOpen(false)}
        onSave={handleSaveCall}
        preselectedProfileId={profile.id}
      />
    </div>
  );
}

export default ProfileDetail;
