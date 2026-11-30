import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Filter,
  ArrowUpDown,
  AlertTriangle,
  Award,
  ChevronDown,
  ChevronUp,
  X,
  Scale,
  Sparkles,
} from 'lucide-react';

import Card from '../ui/Card.jsx';
import DemoBadge from '../ui/DemoBadge.jsx';
import StatTile from '../ui/StatTile.jsx';
import SectionHeader from '../ui/SectionHeader.jsx';
import {
  getAllFinfluencersWithStats,
  getLeaderboardSummary,
  SCORE_WEIGHTS,
  PENALTY_VALUES,
} from '../../lib/credibility.js';
import { formatPercent, formatFollowers } from '../../lib/format.js';

export function MethodologyTab() {
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [specialtyFilter, setSpecialtyFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('score');
  const [isMethodologyOpen, setIsMethodologyOpen] = useState(false);
  const [selectedForCompare, setSelectedForCompare] = useState([]);

  const allFinfluencers = useMemo(() => {
    return getAllFinfluencersWithStats();
  }, []);

  const summary = useMemo(() => {
    return getLeaderboardSummary();
  }, []);

  const filteredFinfluencers = useMemo(() => {
    let list = [...allFinfluencers];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (f) =>
          f.profile.name.toLowerCase().includes(q) ||
          f.profile.handle.toLowerCase().includes(q) ||
          f.profile.specialty.toLowerCase().includes(q)
      );
    }

    if (platformFilter !== 'ALL') {
      list = list.filter((f) => f.profile.platform === platformFilter);
    }

    if (specialtyFilter !== 'ALL') {
      list = list.filter((f) => f.profile.specialty === specialtyFilter);
    }

    list.sort((a, b) => {
      if (sortBy === 'score') return b.credibilityScore - a.credibilityScore;
      if (sortBy === 'hitRate') return b.hitRate - a.hitRate;
      if (sortBy === 'avgReturn') return b.avgReturn - a.avgReturn;
      if (sortBy === 'followers') return b.profile.followers - a.profile.followers;
      if (sortBy === 'calls') return b.totalCalls - a.totalCalls;
      return 0;
    });

    return list;
  }, [allFinfluencers, searchQuery, platformFilter, specialtyFilter, sortBy]);

  const toggleCompare = (id) => {
    setSelectedForCompare((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 2) {
        return [prev[1], id];
      }
      return [...prev, id];
    });
  };

  const compareProfiles = useMemo(() => {
    if (selectedForCompare.length < 2) return null;
    const f1 = allFinfluencers.find((f) => f.profile.id === selectedForCompare[0]);
    const f2 = allFinfluencers.find((f) => f.profile.id === selectedForCompare[1]);
    return f1 && f2 ? [f1, f2] : null;
  }, [allFinfluencers, selectedForCompare]);

  const getPlatformBadge = (platform) => {
    const colors = {
      YouTube: 'bg-red-500/10 text-red-300 border-red-500/25',
      X: 'bg-slate-500/10 text-slate-300 border-slate-500/25',
      Telegram: 'bg-[#818CF8]/10 text-[#818CF8] border-[#818CF8]/25',
      Instagram: 'bg-pink-500/10 text-pink-300 border-pink-500/25',
    };
    return colors[platform] || 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25';
  };

  const getLabelBadge = (label) => {
    const styles = {
      'Strong signals': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      'Mixed signals': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      'Weak signals': 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    };
    return styles[label] || 'bg-slate-500/15 text-slate-300 border-slate-500/30';
  };

  return (
    <div className="space-y-6">
      {/* PROMINENT REQUIRED BANNER */}
      <Card hoverable={false} className="p-4 sm:p-5 border-amber-500/40 bg-[#161208] relative overflow-hidden">
        <div className="flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="text-xs text-amber-100 leading-relaxed">
            <strong className="text-amber-300 text-sm block mb-1 font-heading">
              Fictional sample data used only to demonstrate how a scoring method could work. Not real people.
            </strong>
            This tab exists solely as an academic prototype showing how a rule-based audit scoring formula could evaluate sample creators. Real people never appear on this tab and never receive subjective scores or rankings.
          </div>
        </div>
      </Card>

      {/* HEADER & METHODOLOGY TOGGLE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h2 className="text-xl sm:text-2xl font-bold font-heading text-slate-100">
              Heuristic Scoring Prototype (Demo)
            </h2>
            <DemoBadge text="Fictional model demo" variant="amber" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Simulated demonstration of rule-based weighting, penalty deductions, and transparency flags
          </p>
        </div>

        <button
          onClick={() => setIsMethodologyOpen((prev) => !prev)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#0B1814] border border-emerald-500/20 text-emerald-300 hover:bg-emerald-500/10 transition-colors self-start sm:self-auto"
        >
          <Award className="w-4 h-4 text-emerald-400" />
          <span>How the scoring formula works</span>
          {isMethodologyOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* SUMMARY OVERVIEW TILES */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatTile
          label="Sample Profiles"
          value={String(summary.total)}
          subtext="Fictional test creators"
          trend="neutral"
        />
        <StatTile
          label="Average Hit Rate"
          value={`${summary.avgHitRate}%`}
          subtext="Simulated win rate"
          trend={summary.avgHitRate >= 50 ? 'up' : 'down'}
        />
        <StatTile
          label="Average Score"
          value={`${summary.avgScore}/100`}
          subtext="Composite score index"
          trend="neutral"
        />
        <StatTile
          label="Active Warning Flags"
          value={`${summary.withWarningsCount} of ${summary.total}`}
          subtext="Fictional profiles flagged"
          trend={summary.withWarningsCount > 0 ? 'down' : 'up'}
        />
      </div>

      {/* KEY INSIGHT CALLOUT: FOLLOWERS ≠ CREDIBILITY */}
      <Card hoverable={false} className="p-4 sm:p-5 border-emerald-500/20 bg-gradient-to-r from-[#07130F] to-[#0A1C15]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold font-heading text-slate-100 flex items-center gap-2">
                Fictional Simulation Finding: Audience Size ≠ Trading Quality
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Notice how <strong className="text-rose-400">Vikram 10x Picks</strong> in this synthetic dataset has the highest follower count (1.25M) but the lowest credibility score (<strong className="text-rose-400">0/100</strong>) due to guaranteed-return claims and 0% stop-loss discipline.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-mono">
              1.25M Followers → 0/100 Score
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono">
              185K Followers → 87/100 Score
            </span>
          </div>
        </div>
      </Card>

      {/* COLLAPSIBLE FORMULA BREAKDOWN */}
      {isMethodologyOpen && (
        <Card hoverable={false} className="p-5 sm:p-6 border-emerald-500/30 bg-[#07130F] space-y-4 transition-all">
          <div className="flex items-center justify-between pb-3 border-b border-emerald-500/15">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-400" />
              <h3 className="text-base font-bold font-heading text-slate-100">
                Transparent Credibility Scoring Formula (0 to 100)
              </h3>
            </div>
            <button
              onClick={() => setIsMethodologyOpen(false)}
              className="text-slate-400 hover:text-slate-200 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            The score evaluates historical recommendation performance, risk containment habits, track record depth, and disclosure compliance. It outputs a score between 0 and 100.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-[#091813] border border-emerald-500/15">
              <span className="text-[10px] text-emerald-400 font-mono uppercase block">{SCORE_WEIGHTS.hitRate}% Max</span>
              <strong className="text-xs text-slate-200 block mt-1">Hit Rate</strong>
              <p className="text-[11px] text-slate-400 mt-1">
                Percentage of recommendations resulting in positive net returns.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#091813] border border-emerald-500/15">
              <span className="text-[10px] text-emerald-400 font-mono uppercase block">{SCORE_WEIGHTS.avgReturn}% Max</span>
              <strong className="text-xs text-slate-200 block mt-1">Avg Return</strong>
              <p className="text-[11px] text-slate-400 mt-1">
                Scaled return. +15% yields 20 pts; 0% yields 10 pts; &le; -15% yields 0 pts.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#091813] border border-emerald-500/15">
              <span className="text-[10px] text-emerald-400 font-mono uppercase block">{SCORE_WEIGHTS.riskDiscipline}% Max</span>
              <strong className="text-xs text-slate-200 block mt-1">Risk Discipline</strong>
              <p className="text-[11px] text-slate-400 mt-1">
                Percentage of recommendation calls issued with a predefined stop-loss level.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#091813] border border-emerald-500/15">
              <span className="text-[10px] text-emerald-400 font-mono uppercase block">{SCORE_WEIGHTS.trackRecord}% Max</span>
              <strong className="text-xs text-slate-200 block mt-1">Track Record</strong>
              <p className="text-[11px] text-slate-400 mt-1">
                Sample depth up to 10 pts for volume, plus up to 5 pts for verified years active.
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#091813] border border-emerald-500/15">
              <span className="text-[10px] text-emerald-400 font-mono uppercase block">{SCORE_WEIGHTS.transparency}% Max</span>
              <strong className="text-xs text-slate-200 block mt-1">Transparency</strong>
              <p className="text-[11px] text-slate-400 mt-1">
                10 pts for disclosing paid brand sponsorships + 5 pts for advisor registration claim.
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
            <strong>Deductions &amp; Penalties:</strong>
            <ul className="list-disc list-inside mt-1 space-y-0.5 text-[11px] text-rose-200">
              <li>Claims guaranteed returns: <strong>{PENALTY_VALUES.guaranteedReturns} points</strong> penalty</li>
              <li>Undisclosed commercial promotions: <strong>{PENALTY_VALUES.undisclosedPromotions} points</strong> penalty</li>
              <li>Small sample size (&lt; 10 calls): <strong>{PENALTY_VALUES.smallSample} points</strong> penalty</li>
            </ul>
          </div>
        </Card>
      )}

      {/* SIDE-BY-SIDE COMPARISON BANNER */}
      {compareProfiles && (
        <Card hoverable={false} className="p-5 sm:p-6 border-emerald-500/30 bg-[#091813] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-emerald-500/15">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-emerald-400" />
              <h3 className="text-base font-bold font-heading text-slate-100">
                Side-by-Side Fictional Comparison
              </h3>
            </div>
            <button
              onClick={() => setSelectedForCompare([])}
              className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1"
            >
              Clear Comparison <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-emerald-500/15 text-slate-400">
                  <th className="py-2 px-3">Metric</th>
                  <th className="py-2 px-3">{compareProfiles[0].profile.name}</th>
                  <th className="py-2 px-3">{compareProfiles[1].profile.name}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-500/10">
                <tr>
                  <td className="py-2.5 px-3 text-slate-400">Credibility Score</td>
                  <td className="py-2.5 px-3 font-bold font-heading text-slate-200">
                    {compareProfiles[0].credibilityScore} / 100 ({compareProfiles[0].label})
                  </td>
                  <td className="py-2.5 px-3 font-bold font-heading text-slate-200">
                    {compareProfiles[1].credibilityScore} / 100 ({compareProfiles[1].label})
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 text-slate-400">Audience Followers</td>
                  <td className="py-2.5 px-3 font-mono">{formatFollowers(compareProfiles[0].profile.followers)}</td>
                  <td className="py-2.5 px-3 font-mono">{formatFollowers(compareProfiles[1].profile.followers)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 text-slate-400">Recommendation Hit Rate</td>
                  <td className="py-2.5 px-3 font-mono text-emerald-400 font-semibold">{compareProfiles[0].hitRate}%</td>
                  <td className="py-2.5 px-3 font-mono text-emerald-400 font-semibold">{compareProfiles[1].hitRate}%</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 text-slate-400">Average Return</td>
                  <td className="py-2.5 px-3 font-mono">{formatPercent(compareProfiles[0].avgReturn)}</td>
                  <td className="py-2.5 px-3 font-mono">{formatPercent(compareProfiles[1].avgReturn)}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 text-slate-400">Risk Discipline (% Stop-Loss)</td>
                  <td className="py-2.5 px-3 font-mono">{compareProfiles[0].riskDiscipline}%</td>
                  <td className="py-2.5 px-3 font-mono">{compareProfiles[1].riskDiscipline}%</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 text-slate-400">Claims Guaranteed Returns</td>
                  <td className="py-2.5 px-3">
                    {compareProfiles[0].profile.claimsGuaranteedReturns ? (
                      <span className="text-rose-400 font-semibold">Yes (-20 penalty)</span>
                    ) : (
                      <span className="text-emerald-400">No</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    {compareProfiles[1].profile.claimsGuaranteedReturns ? (
                      <span className="text-rose-400 font-semibold">Yes (-20 penalty)</span>
                    ) : (
                      <span className="text-emerald-400">No</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 text-slate-400">Active Warning Flags</td>
                  <td className="py-2.5 px-3">{compareProfiles[0].warningFlags.length} flags</td>
                  <td className="py-2.5 px-3">{compareProfiles[1].warningFlags.length} flags</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* CONTROLS */}
      <Card hoverable={false} className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search fictional finfluencer by name, handle, or specialty..."
              className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-[#091511] border border-emerald-500/20 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={specialtyFilter}
                onChange={(e) => setSpecialtyFilter(e.target.value)}
                className="py-1.5 px-2.5 rounded-xl bg-[#091511] border border-emerald-500/20 text-slate-200 text-xs focus:outline-none focus:border-emerald-500/50"
              >
                <option value="ALL">All Specialties</option>
                <option value="Swing">Swing Trading</option>
                <option value="Long-term">Long-term Equity</option>
                <option value="Intraday">Intraday Scalping</option>
                <option value="Options">Options Directional</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="py-1.5 px-2.5 rounded-xl bg-[#091511] border border-emerald-500/20 text-slate-200 text-xs focus:outline-none focus:border-emerald-500/50"
              >
                <option value="score">Sort by: Credibility Score</option>
                <option value="hitRate">Sort by: Hit Rate %</option>
                <option value="avgReturn">Sort by: Average Return</option>
                <option value="followers">Sort by: Followers Count</option>
                <option value="calls">Sort by: Total Recommendation Calls</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {['ALL', 'YouTube', 'X', 'Telegram', 'Instagram'].map((plat) => (
            <button
              key={plat}
              onClick={() => setPlatformFilter(plat)}
              className={`px-3 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${
                platformFilter === plat
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200 bg-[#091511] border border-transparent'
              }`}
            >
              {plat === 'ALL' ? 'All Platforms' : plat}
            </button>
          ))}
        </div>
      </Card>

      {/* FICTIONAL LEADERBOARD GRID */}
      <section className="space-y-3">
        <SectionHeader
          title="Fictional Creator Profiles (Demo Dataset)"
          subtitle={`Showing ${filteredFinfluencers.length} synthetic audit profiles`}
          badge={<DemoBadge text="Demo data only" variant="amber" />}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredFinfluencers.map((f, idx) => {
            const isSelected = selectedForCompare.includes(f.profile.id);
            const scoreColor =
              f.credibilityScore >= 75
                ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10'
                : f.credibilityScore >= 50
                ? 'text-amber-400 border-amber-500/30 bg-amber-500/10'
                : 'text-rose-400 border-rose-500/30 bg-rose-500/10';

            return (
              <Card
                key={f.profile.id}
                hoverable={false}
                className={`p-5 flex flex-col justify-between transition-all ${
                  isSelected ? 'border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.2)]' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-700/20 border border-emerald-500/30 flex items-center justify-center font-bold font-heading text-emerald-300 text-sm shrink-0">
                        {f.profile.avatar}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/finfluencers/${f.profile.id}`}
                            className="font-heading font-bold text-base text-slate-100 hover:text-emerald-300 transition-colors truncate"
                          >
                            {f.profile.name}
                          </Link>
                          <span className="text-[10px] text-slate-500 font-mono">#{idx + 1}</span>
                        </div>
                        <p className="text-xs text-slate-400 font-mono">
                          {f.profile.handle} • {formatFollowers(f.profile.followers)} followers
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
                      <div className={`px-2.5 py-1 rounded-xl border font-heading font-extrabold text-base ${scoreColor}`}>
                        {f.credibilityScore} <span className="text-[10px] font-normal text-slate-400">/ 100</span>
                      </div>
                      <span className={`text-[10px] font-semibold mt-1 px-1.5 py-0.5 rounded border ${getLabelBadge(f.label)}`}>
                        {f.label}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 mb-3 text-[11px]">
                    <span className={`px-2 py-0.5 rounded-full font-medium border ${getPlatformBadge(f.profile.platform)}`}>
                      {f.profile.platform}
                    </span>
                    <span className="px-2 py-0.5 rounded-full font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                      {f.profile.specialty}
                    </span>
                    {f.warningFlags.length > 0 ? (
                      <span className="px-2 py-0.5 rounded-full font-medium bg-rose-500/15 text-rose-300 border border-rose-500/25 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        {f.warningFlags.length} flag{f.warningFlags.length > 1 ? 's' : ''}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                        Clean signals
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#081511] border border-emerald-500/10 text-xs mb-3">
                    <div>
                      <span className="text-[10px] text-slate-500 block">Hit Rate</span>
                      <strong className="text-emerald-400 font-mono font-semibold">{f.hitRate}%</strong>
                      <span className="text-[10px] text-slate-500 block">{f.winsCount}W / {f.lossesCount}L</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Avg Return</span>
                      <strong className={`font-mono font-semibold ${f.avgReturn >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {formatPercent(f.avgReturn)}
                      </strong>
                      <span className="text-[10px] text-slate-500 block">Median {formatPercent(f.medianReturn)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">Risk Discipline</span>
                      <strong className="text-slate-200 font-mono font-semibold">{f.riskDiscipline}%</strong>
                      <span className="text-[10px] text-slate-500 block">{f.totalCalls} calls</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-emerald-500/10 flex items-center justify-between text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer text-slate-400 hover:text-slate-200 select-none">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleCompare(f.profile.id)}
                      className="rounded border-emerald-500/30 text-emerald-500 focus:ring-0 bg-[#091511]"
                    />
                    <span>Compare demo</span>
                  </label>

                  <Link
                    to={`/finfluencers/${f.profile.id}`}
                    className="font-medium text-emerald-400 hover:text-emerald-300 hover:underline flex items-center gap-1"
                  >
                    View Demo Breakdown &rarr;
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
