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
import Button from '../components/ui/Button.jsx';
import { DataTag } from '../components/ui/DataTag.jsx';
import StatTile from '../components/ui/StatTile.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { CallModal } from '../components/finfluencers/CallModal.jsx';
import {
  getProfiles,
  getProfileDisplayName,
  getProfileInitials,
} from '../stores/profileStore.js';
import {
  getEvaluatedCallsByProfileId,
  addCall,
} from '../stores/callStore.js';
import { calculateCallStats } from '../utils/callEvaluator.js';
import { STOCKS, marketDataMeta } from '../data/stocks.js';
import { formatINR, formatPercent } from '../utils/format.js';
import { useAuth } from '../hooks/useAuth.js';

export function ProfileDetail() {
  const { id } = useParams();
  const { hasAccess, openLoginPrompt } = useAuth();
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
          actionTo="/finfluencers?tab=profiles"
          actionText="Return to Finfluencers Directory"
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
    <div className="space-y-6 animate-fade-up">
      {/* 1. TOP BREADCRUMB & ACTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          to="/finfluencers?tab=profiles"
          className="inline-flex items-center gap-1.5 text-xs text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors py-1.5 px-3 rounded-xl glass-1 border border-white/[0.06]"
        >
          <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
          <span>Back to Public Profiles Directory</span>
        </Link>

        <Button
          onClick={() => {
            if (!hasAccess) {
              openLoginPrompt({
                featureName: 'Record Tracked Call',
                redirectTo: `/finfluencers/profile/${id}`,
              });
              return;
            }
            setIsAddCallModalOpen(true);
          }}
          variant="primary"
          size="sm"
          icon={Plus}
        >
          Record public call
        </Button>
      </div>

      {/* 2. PROFILE FACTS CARD */}
      <Card hoverable={false} className="p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#080B12] border border-[#3C7BEA]/35 flex items-center justify-center font-mono font-bold text-[#6C9CF5] text-xl shadow-[0_0_20px_rgba(21,88,201,0.22)] shrink-0">
              {initials}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB]">
                  {displayName}
                </h1>
                {profile.anonymized && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-white/[0.05] text-[#A3ADC2]">
                    Anonymized
                  </span>
                )}
                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/[0.05] text-[#F2F5FB]">
                  {profile.platform}
                </span>
                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[#F5B84B]/10 text-[#F5B84B] border border-[#F5B84B]/20">
                  {profile.specialty}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <a
                  href={profile.profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#6C9CF5] hover:underline inline-flex items-center gap-1 font-mono text-[11px]"
                >
                  <span>Public Channel / Profile Page</span>
                  <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                </a>
              </div>
            </div>
          </div>

          <div className="text-left md:text-right shrink-0">
            <DataTag type="sample" label="User-entered · Public sources" />
          </div>
        </div>

        {/* Facts Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-white/[0.06]">
          {/* Followers Fact */}
          <div className="p-4 rounded-xl glass-1 border border-white/[0.06] space-y-1">
            <span className="text-[10px] text-[#6B7690] uppercase font-mono tracking-wider block">Audience Followers</span>
            <div className="font-mono text-base font-semibold text-[#F2F5FB]">
              {profile.followers !== null && profile.followers !== undefined
                ? Number(profile.followers).toLocaleString('en-IN')
                : 'Not specified'}
            </div>
            {profile.followersAsOf && (
              <span className="text-[10px] text-[#A3ADC2] block font-mono">
                As of {profile.followersAsOf}
              </span>
            )}
            {profile.followersSourceNote && (
              <span className="text-[10px] text-[#6B7690] block italic">
                Note: {profile.followersSourceNote}
              </span>
            )}
          </div>

          {/* SEBI Status Fact */}
          <div className="p-4 rounded-xl glass-1 border border-white/[0.06] space-y-1 md:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-[#6B7690] uppercase font-mono tracking-wider flex items-center gap-1">
                <Shield className="w-3 h-3 text-[#6C9CF5]" strokeWidth={1.5} />
                SEBI Registration Disclosure
              </span>
              <a
                href="https://www.sebi.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] text-[#6C9CF5] hover:underline inline-flex items-center gap-1 font-mono"
              >
                <span>Verify on SEBI portal</span>
                <ExternalLink className="w-2.5 h-2.5" strokeWidth={1.5} />
              </a>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-semibold text-[#F2F5FB]">
                {profile.sebiStatus}
              </span>
              {profile.sebiRegNo && (
                <span className="text-xs text-[#A3ADC2] font-mono">
                  (Reg: {profile.sebiRegNo})
                </span>
              )}
            </div>

            {profile.sebiCheckedOn && (
              <p className="text-[11px] text-[#A3ADC2]">
                Self-checked by user on {profile.sebiCheckedOn}, unverified by this app
              </p>
            )}

            {profile.sebiStatus === 'Not found on SEBI search' && (
              <p className="text-[11px] text-[#6B7690] italic">
                Notice: Not found does not by itself imply any statutory violation.
              </p>
            )}

            {profile.sebiSourceNote && (
              <p className="text-[10px] text-[#6B7690]">
                Note: {profile.sebiSourceNote}
              </p>
            )}
          </div>
        </div>

        {/* Notes */}
        {profile.notes && (
          <div className="p-3.5 rounded-xl glass-1 border border-white/[0.06] text-xs text-[#F2F5FB]">
            <strong className="text-[#A3ADC2] block text-[10px] uppercase font-mono tracking-wider mb-1">
              Public Observation Notes
            </strong>
            <p className="leading-relaxed">{profile.notes}</p>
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
        <Card hoverable={false} className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
            <div>
              <h2 className="font-serif text-lg text-[#F2F5FB]">
                Tracked Calls Return %
              </h2>
              <p className="text-xs text-[#A3ADC2]">
                Evaluated against daily closing prices from market snapshot
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="flex items-center gap-1.5 text-[#F2F5FB]">
                <span className="w-2 h-2 rounded-full bg-[#d4ff24] inline-block" />
                Target Hit
              </span>
              <span className="flex items-center gap-1.5 text-[#F2F5FB]">
                <span className="w-2 h-2 rounded-full bg-[#FF5C70] inline-block" />
                Stop-Loss Hit
              </span>
              <span className="flex items-center gap-1.5 text-[#F2F5FB]">
                <span className="w-2 h-2 rounded-full bg-[#6C9CF5] inline-block" />
                Open
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.04)" vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="#6B7690"
                  fontSize={10}
                  fontFamily="JetBrains Mono"
                  tickLine={false}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis
                  stroke="#6B7690"
                  fontSize={11}
                  fontFamily="JetBrains Mono"
                  tickLine={false}
                  tickFormatter={(val) => `${val}%`}
                />
                <ReferenceLine y={0} stroke="rgba(255, 255, 255, 0.1)" />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="glass-3 border border-white/[0.1] p-3 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.7)] text-xs space-y-1">
                          <strong className="text-[#F2F5FB] font-mono block">{d.symbol} ({d.action})</strong>
                          <span className="text-[#A3ADC2] block font-mono text-[10px]">Date: {d.date}</span>
                          <span className="text-[#A3ADC2] block">Status: {d.status}</span>
                          <span
                            className={`font-mono font-semibold block ${
                              d.returnPercent >= 0 ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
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
                    let color = '#6C9CF5';
                    if (entry.status === 'Target hit') color = '#d4ff24';
                    if (entry.status === 'Stop-loss hit') color = '#FF5C70';
                    return <Cell key={`cell-${index}`} fill={color} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* 5. FULL CALLS TABLE */}
      <Card hoverable={false} className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
          <div>
            <h2 className="font-serif text-lg text-[#F2F5FB]">
              Tracked Calls History ({calls.length})
            </h2>
            <p className="text-xs text-[#A3ADC2]">
              All recorded public calls for this creator
            </p>
          </div>
          <button
            onClick={() => setIsAddCallModalOpen(true)}
            className="px-3 py-1.5 rounded-lg glass-1 hover:border-white/[0.15] text-[#F2F5FB] text-xs font-mono transition-all self-start sm:self-auto"
          >
            + Record New Call
          </button>
        </div>

        {calls.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#A3ADC2] space-y-2 font-mono">
            <p>No trading calls have been recorded for this profile yet.</p>
            <button
              onClick={() => setIsAddCallModalOpen(true)}
              className="text-[#6C9CF5] hover:underline"
            >
              Add the first call now &rarr;
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] bg-[#080B12]/90 text-[#A3ADC2] uppercase font-mono text-[10px] tracking-wider">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Symbol</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3 text-right">Entry</th>
                  <th className="py-2.5 px-3 text-right">Target</th>
                  <th className="py-2.5 px-3 text-right">Stop-Loss</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Return %</th>
                  <th className="py-2.5 px-3 text-right">Days</th>
                  <th className="py-2.5 px-3 text-center">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04] text-[#F2F5FB]">
                {calls.map((c) => {
                  const evalData = c.evaluation || {};
                  const statusStyle = {
                    'Target hit': 'bg-[#d4ff24]/15 text-[#d4ff24]',
                    'Stop-loss hit': 'bg-[#FF5C70]/15 text-[#FF5C70]',
                    'Open': 'bg-[#6C9CF5]/15 text-[#6C9CF5]',
                    'Not evaluable': 'bg-white/[0.06] text-[#A3ADC2]',
                  }[evalData.status] || 'bg-white/[0.06] text-[#A3ADC2]';

                  return (
                    <tr key={c.id} className="hover:bg-[#1558c9]/[0.06] transition-colors">
                      <td className="py-2.5 px-3 font-mono text-[#A3ADC2] whitespace-nowrap">
                        {c.callDate}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold whitespace-nowrap">
                        <Link
                          to={`/discover/${c.symbol}`}
                          className="text-[#F2F5FB] hover:text-[#6C9CF5] transition-colors"
                        >
                          {c.symbol}
                        </Link>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium ${
                            c.action === 'BUY'
                              ? 'bg-[#d4ff24]/15 text-[#d4ff24]'
                              : 'bg-[#FF5C70]/15 text-[#FF5C70]'
                          }`}
                        >
                          {c.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#F2F5FB] whitespace-nowrap">
                        {formatINR(c.entryPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#A3ADC2] whitespace-nowrap">
                        {formatINR(c.targetPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#A3ADC2] whitespace-nowrap">
                        {formatINR(c.stopLossPrice)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium ${statusStyle}`}>
                          {evalData.status || 'Unknown'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-medium whitespace-nowrap">
                        {typeof evalData.returnPercent === 'number' ? (
                          <span className={evalData.returnPercent >= 0 ? 'text-[#d4ff24]' : 'text-[#FF5C70]'}>
                            {formatPercent(evalData.returnPercent)}
                          </span>
                        ) : (
                          <span className="text-[#6B7690]">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#A3ADC2] whitespace-nowrap">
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
                          className="p-1 rounded text-[#A3ADC2] hover:text-[#6C9CF5] hover:bg-white/[0.05] inline-flex transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="pt-2 text-[11px] text-[#A3ADC2] leading-relaxed">
          Outcomes use daily closing prices from the market data snapshot (Yahoo Finance, unofficial, delayed as of {snapshotDateFormatted}). Intraday extremities are not captured. User-entered from public sources · unverified by this app.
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
