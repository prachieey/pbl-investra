import React, { useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Users,
  ChevronLeft,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Target,
  Clock,
  ExternalLink,
  Award,
  HelpCircle,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from 'recharts';

import Card from '../components/ui/Card.jsx';
import DemoBadge from '../components/ui/DemoBadge.jsx';
import StatTile from '../components/ui/StatTile.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { getFinfluencerById, SCORE_WEIGHTS } from '../lib/credibility.js';
import { formatINR, formatPercent, formatFollowers } from '../lib/format.js';

export function FinfluencerDetail() {
  const { id } = useParams();
  const [outcomeFilter, setOutcomeFilter] = useState('ALL'); // 'ALL' | 'WINS' | 'LOSSES'

  // Retrieve finfluencer data with full audited stats
  const data = useMemo(() => {
    return getFinfluencerById(id);
  }, [id]);

  // Filter recommendations based on active tab
  const filteredRecs = useMemo(() => {
    if (!data?.recommendations) return [];
    if (outcomeFilter === 'WINS') {
      return data.recommendations.filter((r) => Number(r.returnPercent) > 0);
    }
    if (outcomeFilter === 'LOSSES') {
      return data.recommendations.filter((r) => Number(r.returnPercent) < 0);
    }
    return data.recommendations;
  }, [data, outcomeFilter]);

  // Outcome distribution data for BarChart
  const outcomeChartData = useMemo(() => {
    if (!data?.outcomeCounts) return [];
    return Object.entries(data.outcomeCounts)
      .map(([name, count]) => ({ name, count }))
      .filter((item) => item.count > 0);
  }, [data]);

  if (!data) {
    return (
      <div className="space-y-6">
        <EmptyState
          icon={Users}
          title="Fictional Demo Profile Not Found"
          description={`No fictional sample profile matches "${id}". This methodology demonstration uses predefined synthetic profiles.`}
          actionLabel="← Return to Methodology Demo"
          actionTo="/finfluencers?tab=method"
          featureTag="Fictional Demo 404"
        />
      </div>
    );
  }

  const { profile, breakdown } = data;

  // Platform color badge
  const platformColor = {
    YouTube: 'bg-red-500/10 text-red-300 border-red-500/25',
    X: 'bg-slate-500/10 text-slate-300 border-slate-500/25',
    Telegram: 'bg-sky-500/10 text-sky-300 border-sky-500/25',
    Instagram: 'bg-pink-500/10 text-pink-300 border-pink-500/25',
  }[profile.platform] || 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25';

  // Label badge color
  const labelColor = {
    'Strong signals': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    'Mixed signals': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    'Weak signals': 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  }[data.label];

  const scoreTextColor =
    data.credibilityScore >= 75
      ? 'text-emerald-400'
      : data.credibilityScore >= 50
      ? 'text-amber-400'
      : 'text-rose-400';

  return (
    <div className="space-y-6">
      {/* 0. PROMINENT REQUIRED BANNER */}
      <Card hoverable={false} className="p-4 sm:p-5 border-amber-500/40 bg-[#161208] relative overflow-hidden">
        <div className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="text-xs text-amber-100 leading-relaxed">
            <strong className="text-amber-300 text-sm block mb-1 font-heading">
              Fictional sample data used only to demonstrate how a scoring method could work. Not real people.
            </strong>
            This profile and its recommendation history are synthetic test data created strictly to demonstrate the heuristic scoring formula. Real people never appear on this tab and never receive scores.
          </div>
        </div>
      </Card>

      {/* 1. TOP NAVIGATION & NOTICE BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          to="/finfluencers?tab=method"
          className="inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 transition-colors font-medium self-start"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Methodology Demo
        </Link>
        <DemoBadge text="Fictional Demo Profile" variant="amber" />
      </div>

      {/* 2. PROFILE HERO HEADER CARD */}
      <Card hoverable={false} className="p-5 sm:p-7 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Left: Avatar & Identity */}
          <div className="flex items-start sm:items-center gap-4 sm:gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-700/20 border-2 border-emerald-500/30 flex items-center justify-center text-xl sm:text-2xl font-bold font-heading text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.15)] shrink-0">
              {profile.avatar}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h2 className="text-xl sm:text-2xl font-bold font-heading text-slate-100">
                  {profile.name}
                </h2>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${platformColor}`}>
                  {profile.platform}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                  {profile.specialty} Specialist
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 font-mono mb-2">
                {profile.handle} • {formatFollowers(profile.followers)} followers • {profile.yearsActive} years active
              </p>
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                {profile.bio}
              </p>
            </div>
          </div>

          {/* Right: Score Summary Pill */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 p-4 rounded-2xl bg-[#081511] border border-emerald-500/20 shrink-0">
            <div className="text-left lg:text-right">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-medium">
                Credibility Score
              </span>
              <div className="flex items-baseline gap-1">
                <span className={`text-3xl sm:text-4xl font-extrabold font-heading ${scoreTextColor}`}>
                  {data.credibilityScore}
                </span>
                <span className="text-xs text-slate-500 font-mono">/ 100</span>
              </div>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${labelColor}`}>
              {data.label}
            </span>
          </div>
        </div>

        {/* Regulatory Disclosure Sub-Bar */}
        <div className="mt-5 pt-4 border-t border-emerald-500/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="text-slate-500">SEBI Registration Status:</span>
              <strong className="text-slate-200">
                {profile.registeredAdvisorClaim}
              </strong>
              <span className="text-[10px] text-amber-400/80 font-mono">(Unverified Fictional Claim)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="text-slate-500">Brand Promotions:</span>
              <strong className={profile.disclosesPaidPromotions ? 'text-emerald-300' : 'text-rose-300'}>
                {profile.disclosesPaidPromotions ? 'Discloses Sponsors' : 'Undisclosed'}
              </strong>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="text-slate-500">Return Guarantees:</span>
              <strong className={profile.claimsGuaranteedReturns ? 'text-rose-400 font-semibold' : 'text-emerald-300'}>
                {profile.claimsGuaranteedReturns ? 'Claims Guaranteed Returns' : 'No Guaranteed Claims'}
              </strong>
            </span>
          </div>
        </div>
      </Card>

      {/* 3. SCORE BREAKDOWN & WARNING FLAGS ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Detailed Component Formula Breakdown */}
        <Card hoverable={false} className="p-5 sm:p-6 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-emerald-500/15">
            <div>
              <h3 className="text-base font-bold font-heading text-slate-100 flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-400" />
                Transparent Score Component Breakdown
              </h3>
              <p className="text-xs text-slate-400">
                Weights and point contributions computed by the rule-based credibility engine
              </p>
            </div>
            <span className="text-xs font-mono text-emerald-400 font-semibold">
              Max 100 Pts
            </span>
          </div>

          <div className="space-y-3.5">
            {/* Component 1: Hit Rate */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">
                  1. Recommendation Hit Rate ({SCORE_WEIGHTS.hitRate}% weight)
                </span>
                <span className="font-mono text-emerald-300 font-semibold">
                  {breakdown.hitRatePts} / {SCORE_WEIGHTS.hitRate} pts ({data.hitRate}% wins)
                </span>
              </div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${(breakdown.hitRatePts / SCORE_WEIGHTS.hitRate) * 100}%` }}
                />
              </div>
            </div>

            {/* Component 2: Average Return */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">
                  2. Average Return Performance ({SCORE_WEIGHTS.avgReturn}% weight)
                </span>
                <span className="font-mono text-emerald-300 font-semibold">
                  {breakdown.avgReturnPts} / {SCORE_WEIGHTS.avgReturn} pts ({formatPercent(data.avgReturn)})
                </span>
              </div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${(breakdown.avgReturnPts / SCORE_WEIGHTS.avgReturn) * 100}%` }}
                />
              </div>
            </div>

            {/* Component 3: Risk Discipline */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">
                  3. Risk Discipline & Stop-Losses ({SCORE_WEIGHTS.riskDiscipline}% weight)
                </span>
                <span className="font-mono text-emerald-300 font-semibold">
                  {breakdown.riskDisciplinePts} / {SCORE_WEIGHTS.riskDiscipline} pts ({data.riskDiscipline}% with stop-loss)
                </span>
              </div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${(breakdown.riskDisciplinePts / SCORE_WEIGHTS.riskDiscipline) * 100}%` }}
                />
              </div>
            </div>

            {/* Component 4: Track Record */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">
                  4. Track Record & Sample Size ({SCORE_WEIGHTS.trackRecord}% weight)
                </span>
                <span className="font-mono text-emerald-300 font-semibold">
                  {breakdown.trackRecordPts} / {SCORE_WEIGHTS.trackRecord} pts ({data.totalCalls} calls, {profile.yearsActive} yrs)
                </span>
              </div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${(breakdown.trackRecordPts / SCORE_WEIGHTS.trackRecord) * 100}%` }}
                />
              </div>
            </div>

            {/* Component 5: Transparency */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 font-medium">
                  5. Transparency & Governance ({SCORE_WEIGHTS.transparency}% weight)
                </span>
                <span className="font-mono text-emerald-300 font-semibold">
                  {breakdown.transparencyPts} / {SCORE_WEIGHTS.transparency} pts
                </span>
              </div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${(breakdown.transparencyPts / SCORE_WEIGHTS.transparency) * 100}%` }}
                />
              </div>
            </div>
          </div>

          {/* Deductions / Penalties line */}
          {breakdown.penalties.length > 0 && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                Active Penalties Applied: {breakdown.penalties.map((p) => `${p.label} (${p.penalty} pts)`).join(', ')}
              </span>
              <strong className="font-mono font-bold text-rose-400">
                {breakdown.penaltySum} pts
              </strong>
            </div>
          )}
        </Card>

        {/* Right 1 Col: Warning Flags Box */}
        <Card hoverable={false} className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-emerald-500/15 mb-3">
              <h3 className="text-base font-bold font-heading text-slate-100 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Audit Warning Flags ({data.warningFlags.length})
              </h3>
            </div>

            {data.warningFlags.length === 0 ? (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-start gap-3 mt-4">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-semibold mb-0.5">Clean Signal Profile</strong>
                  No major risk discipline violations, guaranteed return claims, or undisclosed brand sponsors detected in sample history.
                </div>
              </div>
            ) : (
              <ul className="space-y-2 mt-2">
                {data.warningFlags.map((flag, idx) => (
                  <li
                    key={idx}
                    className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-200 flex items-start gap-2"
                  >
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-3 rounded-xl bg-[#081511] border border-emerald-500/15 text-[11px] text-slate-400 mt-4">
            <span className="text-slate-300 font-semibold block mb-0.5">Objective Signal Policy:</span>
            INVESTRA evaluates past recommendation outcomes and disclosure transparency. Scores are not character assessments or fraud verdicts.
          </div>
        </Card>
      </div>

      {/* 4. PERFORMANCE STAT TILES ROW */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatTile
          label="Hit Rate"
          value={`${data.hitRate}%`}
          subtext={`${data.winsCount}W / ${data.lossesCount}L of ${data.totalCalls}`}
          trend={data.hitRate >= 60 ? 'up' : data.hitRate < 50 ? 'down' : 'neutral'}
        />
        <StatTile
          label="Avg Call Return"
          value={formatPercent(data.avgReturn)}
          subtext={`Median: ${formatPercent(data.medianReturn)}`}
          trend={data.avgReturn > 0 ? 'up' : data.avgReturn < 0 ? 'down' : 'neutral'}
        />
        <StatTile
          label="Best Call"
          value={data.bestCall ? formatPercent(data.bestCall.returnPercent) : '—'}
          subtext={data.bestCall ? `${data.bestCall.symbol} (${data.bestCall.action})` : '—'}
          trend="up"
        />
        <StatTile
          label="Worst Call"
          value={data.worstCall ? formatPercent(data.worstCall.returnPercent) : '—'}
          subtext={data.worstCall ? `${data.worstCall.symbol} (${data.worstCall.action})` : '—'}
          trend="down"
        />
        <StatTile
          label="Risk Discipline"
          value={`${data.riskDiscipline}%`}
          subtext={`${data.stopLossCount} of ${data.totalCalls} with stop-loss`}
          trend={data.riskDiscipline >= 80 ? 'up' : data.riskDiscipline < 50 ? 'down' : 'neutral'}
        />
        <StatTile
          label="Avg Holding"
          value={`${data.avgHoldingDays} days`}
          subtext={`${data.totalCalls} sample calls`}
          trend="neutral"
        />
      </div>

      {/* 5. CHARTS: CUMULATIVE RETURN & OUTCOME BREAKDOWN */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Cumulative Return AreaChart */}
        <Card hoverable={false} className="p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-center justify-between pb-3 border-b border-emerald-500/15 mb-4">
            <div>
              <h3 className="text-base font-bold font-heading text-slate-100 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                Cumulative Return Progression Over Time
              </h3>
              <p className="text-xs text-slate-400">
                Sum of recommendation returns plotted chronologically across the sample period
              </p>
            </div>
            <DemoBadge text="Cumulative %" variant="slate" />
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.cumulativeHistory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="cumReturnGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#10b981" strokeOpacity={0.08} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={{ stroke: '#10b981', strokeOpacity: 0.15 }}
                  tickFormatter={(d) => {
                    const dt = new Date(d);
                    return isNaN(dt.getTime()) ? d : dt.toLocaleDateString('en-IN', { month: 'short' });
                  }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={{ stroke: '#10b981', strokeOpacity: 0.15 }}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      const isPos = d.callReturn >= 0;
                      return (
                        <div className="p-3 rounded-xl bg-[#091813] border border-emerald-500/30 text-xs shadow-xl space-y-1">
                          <p className="font-semibold text-slate-200">
                            Call #{d.index}: {d.symbol} ({d.action})
                          </p>
                          <p className="text-slate-400">Date: {d.date}</p>
                          <p className={isPos ? 'text-emerald-300' : 'text-rose-300'}>
                            Call Return: {formatPercent(d.callReturn)}
                          </p>
                          <p className="text-slate-300 font-semibold pt-1 border-t border-emerald-500/20">
                            Cumulative: {formatPercent(d.cumulativeReturn)}
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeReturn"
                  stroke="#10B981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#cumReturnGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Right 1 Col: Outcome Distribution BarChart */}
        <Card hoverable={false} className="p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-emerald-500/15 mb-4">
              <div>
                <h3 className="text-base font-bold font-heading text-slate-100 flex items-center gap-2">
                  <Target className="w-4 h-4 text-emerald-400" />
                  Outcome Breakdown
                </h3>
                <p className="text-xs text-slate-400">
                  Distribution of final exit triggers
                </p>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={outcomeChartData} layout="vertical" margin={{ top: 5, right: 20, left: 25, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#10b981" strokeOpacity={0.08} horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                    width={85}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const d = payload[0].payload;
                        return (
                          <div className="p-2 rounded-lg bg-[#091813] border border-emerald-500/30 text-xs text-slate-200">
                            <strong>{d.name}:</strong> {d.count} calls
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {outcomeChartData.map((entry, index) => {
                      const color =
                        entry.name === 'Target hit'
                          ? '#10B981'
                          : entry.name === 'Closed in profit'
                          ? '#059669'
                          : entry.name === 'Stop-loss hit'
                          ? '#F43F5E'
                          : entry.name === 'Closed in loss'
                          ? '#E11D48'
                          : '#64748B';
                      return <Cell key={`cell-${index}`} fill={color} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 italic text-center pt-2">
            Target hit & stop-loss hit reflect strict risk exits
          </div>
        </Card>
      </div>

      {/* 6. RECOMMENDATION HISTORY TABLE */}
      <Card hoverable={false} className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-500/15">
          <div>
            <h3 className="text-base font-bold font-heading text-slate-100 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              Audited Recommendation History ({data.totalCalls})
            </h3>
            <p className="text-xs text-slate-400">
              Deterministic sample recommendations with entry, exit, stop-loss, and calculated return
            </p>
          </div>

          {/* Outcome Filter Tabs */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#081511] border border-emerald-500/20 self-start sm:self-auto text-xs">
            <button
              onClick={() => setOutcomeFilter('ALL')}
              className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                outcomeFilter === 'ALL'
                  ? 'bg-emerald-500/25 text-emerald-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All ({data.totalCalls})
            </button>
            <button
              onClick={() => setOutcomeFilter('WINS')}
              className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                outcomeFilter === 'WINS'
                  ? 'bg-emerald-500/25 text-emerald-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Wins ({data.winsCount})
            </button>
            <button
              onClick={() => setOutcomeFilter('LOSSES')}
              className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                outcomeFilter === 'LOSSES'
                  ? 'bg-rose-500/25 text-rose-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Losses ({data.lossesCount})
            </button>
          </div>
        </div>

        {/* Scrollable Table Container */}
        <div className="overflow-x-auto rounded-xl border border-emerald-500/15">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-[#091813] text-slate-400 uppercase tracking-wider text-[10px] font-semibold border-b border-emerald-500/15">
              <tr>
                <th className="py-3 px-3.5">Date</th>
                <th className="py-3 px-3.5">Symbol</th>
                <th className="py-3 px-3.5">Action</th>
                <th className="py-3 px-3.5 text-right">Entry</th>
                <th className="py-3 px-3.5 text-right">Target</th>
                <th className="py-3 px-3.5 text-right">Stop-Loss</th>
                <th className="py-3 px-3.5 text-right">Exit</th>
                <th className="py-3 px-3.5 text-right">Return</th>
                <th className="py-3 px-3.5">Outcome</th>
                <th className="py-3 px-3.5 text-right">Holding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-500/10">
              {filteredRecs.map((rec) => {
                const isPos = Number(rec.returnPercent) > 0;
                const isLoss = Number(rec.returnPercent) < 0;

                const outcomeBadgeColor =
                  rec.outcome === 'Target hit'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : rec.outcome === 'Closed in profit'
                    ? 'bg-teal-500/15 text-teal-300 border-teal-500/30'
                    : rec.outcome === 'Stop-loss hit'
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                    : rec.outcome === 'Closed in loss'
                    ? 'bg-red-500/15 text-red-300 border-red-500/30'
                    : 'bg-slate-500/15 text-slate-300 border-slate-500/30';

                return (
                  <tr key={rec.id} className="hover:bg-emerald-500/5 transition-colors">
                    <td className="py-3 px-3.5 font-mono text-slate-400">
                      {rec.date}
                    </td>
                    <td className="py-3 px-3.5">
                      <Link
                        to={`/discover/${rec.symbol}`}
                        className="font-bold text-emerald-400 hover:text-emerald-300 hover:underline flex items-center gap-1"
                      >
                        {rec.symbol}
                        <ExternalLink className="w-3 h-3 text-slate-500" />
                      </Link>
                    </td>
                    <td className="py-3 px-3.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider ${
                          rec.action === 'BUY'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {rec.action}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right font-mono text-slate-300">
                      {formatINR(rec.entryPrice)}
                    </td>
                    <td className="py-3 px-3.5 text-right font-mono text-slate-300">
                      {formatINR(rec.targetPrice)}
                    </td>
                    <td className="py-3 px-3.5 text-right font-mono text-slate-400">
                      {rec.stopLoss ? formatINR(rec.stopLoss) : <span className="text-slate-600">—</span>}
                    </td>
                    <td className="py-3 px-3.5 text-right font-mono text-slate-300">
                      {formatINR(rec.exitPrice)}
                    </td>
                    <td className="py-3 px-3.5 text-right font-mono font-bold">
                      <span className={isPos ? 'text-emerald-400' : isLoss ? 'text-rose-400' : 'text-slate-400'}>
                        {formatPercent(rec.returnPercent)}
                      </span>
                    </td>
                    <td className="py-3 px-3.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${outcomeBadgeColor}`}>
                        {rec.outcome}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right font-mono text-slate-400">
                      {rec.holdingDays}d
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 7. METHODOLOGY & EDUCATIONAL NOTICE */}
      <Card hoverable={false} className="p-4 sm:p-5 border-emerald-500/20 bg-[#07130F]">
        <div className="flex items-start gap-3">
          <HelpCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-400 leading-relaxed">
            <strong className="text-slate-200">Demonstration Project Disclaimer:</strong> All recommendation prices, entry/exit levels, and outcomes in this profile are fictional demonstrations written for this college project. They do not represent real historical trades, real financial accounts, or investment advice.
          </div>
        </div>
      </Card>
    </div>
  );
}

export default FinfluencerDetail;
