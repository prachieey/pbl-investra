import React, { useState, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  BrainCircuit,
  Search,
  SlidersHorizontal,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  HelpCircle,
  Zap,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import { NEWS_HEADLINES } from '../data/news.js';
import { STOCKS } from '../data/stocks.js';
import {
  analyzeText,
  analyzeAll,
  marketMood,
  summarizeBySymbol,
} from '../lib/sentiment.js';

import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import DemoBadge from '../components/ui/DemoBadge.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

// Custom dark Recharts tooltip for distribution chart
function SentimentChartTooltip({ active, payload }) {
  if (active && payload && payload.length) {
    const data = payload[0];
    return (
      <div className="bg-[#0E0F14]/95 backdrop-blur-xl border border-white/15 p-2.5 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.85)] text-xs">
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: data.payload.color }}
          />
          <span className="font-bold text-slate-200">{data.name}</span>
        </div>
        <div className="mt-1 text-slate-300 font-mono text-[11px]">
          {data.value} headlines ({data.payload.percentage}%)
        </div>
      </div>
    );
  }
  return null;
}

// Relative / formatted date helper relative to fixed anchor
function formatNewsDate(isoDateStr) {
  const d = new Date(isoDateStr);
  const anchor = new Date('2026-10-22T21:00:00Z');
  const diffHours = Math.floor((anchor - d) / (1000 * 60 * 60));
  const diffDays = Math.floor(diffHours / 24);

  if (diffHours < 24) return `${Math.max(1, diffHours)}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 14) return `${diffDays}d ago`;
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

export function Insights() {
  const [searchParams, setSearchParams] = useSearchParams();

  // 1. Read Filter State from URL
  const sentimentFilter = searchParams.get('sentiment') || 'All'; // 'All' | 'Positive' | 'Neutral' | 'Negative'
  const stockFilter = searchParams.get('symbol') || 'All';
  const topicFilter = searchParams.get('topic') || 'All';
  const searchQuery = searchParams.get('q') || '';

  // 2. Interactive Analyzer Local State
  const [analyzerText, setAnalyzerText] = useState(
    'Company reports record profit and strong growth'
  );
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  // 3. Run Rule-Based Analysis over All Headlines
  const analyzedNews = useMemo(() => {
    return analyzeAll(NEWS_HEADLINES);
  }, []);

  // 4. Overall Market Mood & Stock Rankings
  const mood = useMemo(() => marketMood(analyzedNews), [analyzedNews]);
  const stockSummaries = useMemo(() => {
    return summarizeBySymbol(analyzedNews).sort(
      (a, b) => b.averageScore - a.averageScore
    );
  }, [analyzedNews]);

  // 5. Distinct Topics for Filter Dropdown
  const topics = useMemo(() => {
    const set = new Set(NEWS_HEADLINES.map((item) => item.topic));
    return ['All', ...Array.from(set).sort()];
  }, []);

  // 6. Distinct Stocks for Filter Dropdown
  const availableStockSymbols = useMemo(() => {
    return ['All', ...STOCKS.map((s) => s.symbol).sort()];
  }, []);

  // 7. Update Filter Query Helper
  const updateParam = (key, value) => {
    const updated = new URLSearchParams(searchParams);
    if (!value || value === 'All' || value === '') {
      updated.delete(key);
    } else {
      updated.set(key, String(value));
    }
    setSearchParams(updated, { replace: true });
  };

  const handleResetFilters = () => {
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const hasActiveFilters =
    sentimentFilter !== 'All' ||
    stockFilter !== 'All' ||
    topicFilter !== 'All' ||
    searchQuery !== '';

  // 8. Filtered Headlines Feed
  const filteredHeadlines = useMemo(() => {
    return analyzedNews.filter((item) => {
      // Sentiment filter
      if (
        sentimentFilter !== 'All' &&
        item.sentiment.label.toLowerCase() !== sentimentFilter.toLowerCase()
      ) {
        return false;
      }

      // Stock filter
      if (
        stockFilter !== 'All' &&
        !item.symbols.map((s) => s.toUpperCase()).includes(stockFilter.toUpperCase())
      ) {
        return false;
      }

      // Topic filter
      if (
        topicFilter !== 'All' &&
        item.topic.toLowerCase() !== topicFilter.toLowerCase()
      ) {
        return false;
      }

      // Search Query filter
      if (searchQuery.trim() !== '') {
        const q = searchQuery.trim().toLowerCase();
        const matchHeadline = item.headline.toLowerCase().includes(q);
        const matchSource = item.source.toLowerCase().includes(q);
        const matchSymbol = item.symbols.some((s) =>
          s.toLowerCase().includes(q)
        );
        if (!matchHeadline && !matchSource && !matchSymbol) {
          return false;
        }
      }

      return true;
    });
  }, [analyzedNews, sentimentFilter, stockFilter, topicFilter, searchQuery]);

  // 9. Interactive Analyzer Result
  const analyzerResult = useMemo(() => {
    return analyzeText(analyzerText);
  }, [analyzerText]);

  // Plain-English Explanation Builder for Analyzer
  const analyzerExplanation = useMemo(() => {
    if (!analyzerResult.matchedTerms || analyzerResult.matchedTerms.length === 0) {
      return 'Neutral: No directional financial keywords matched in the lexicon.';
    }

    const descriptions = analyzerResult.matchedTerms.map((t) => {
      if (t.negated) {
        return `"${t.term}" (weight ${t.weight}, inverted by negator)`;
      }
      const dir = t.polarity > 0 ? '+' : '-';
      const intens = t.intensified ? ' x1.5 intensifier' : '';
      return `"${t.term}" (${dir}${t.weight}${intens})`;
    });

    return `${analyzerResult.label} because: ${descriptions.join(', ')}.`;
  }, [analyzerResult]);

  // Chart Data for Distribution Donut
  const distributionData = useMemo(() => {
    const total = mood.totalCount || 1;
    return [
      {
        name: 'Positive',
        value: mood.positiveCount,
        percentage: Math.round((mood.positiveCount / total) * 100),
        color: '#10B981',
      },
      {
        name: 'Neutral',
        value: mood.neutralCount,
        percentage: Math.round((mood.neutralCount / total) * 100),
        color: '#64748B',
      },
      {
        name: 'Negative',
        value: mood.negativeCount,
        percentage: Math.round((mood.negativeCount / total) * 100),
        color: '#EF4444',
      },
    ];
  }, [mood]);

  return (
    <div className="space-y-6">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h2 className="text-xl sm:text-2xl font-bold font-heading text-slate-100 flex items-center gap-2">
              <BrainCircuit className="w-6 h-6 text-emerald-400" />
              AI Insights
            </h2>
            <DemoBadge text="Sample headlines • Rule-based" variant="amber" />
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Rule-based sentiment analysis of sample news headlines using deterministic keyword scoring
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="slate" size="sm">
            40 Fictional Headlines
          </Badge>
          <Badge variant="emerald" size="sm">
            16 Large-Cap Stocks
          </Badge>
        </div>
      </div>

      {/* 2. MARKET MOOD CARD */}
      <Card
        hoverable={false}
        className="p-5 sm:p-6 bg-gradient-to-br from-[#102922] via-[#0E201B] to-[#0A1713] border-emerald-500/30 relative overflow-hidden"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Left: Overall Mood Score & Templated Sentence */}
          <div className="space-y-3 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Simulated Market Mood Index
              </span>
              <DemoBadge text="Rule-based score" variant="slate" />
            </div>

            <div className="flex items-baseline gap-3">
              <span className="text-3xl sm:text-4xl font-extrabold font-heading text-slate-100">
                {mood.overallScore > 0 ? `+${mood.overallScore.toFixed(2)}` : mood.overallScore.toFixed(2)}
              </span>
              <Badge
                variant={
                  mood.label === 'Positive'
                    ? 'emerald'
                    : mood.label === 'Negative'
                    ? 'red'
                    : 'slate'
                }
                size="md"
              >
                {mood.label}
              </Badge>
            </div>

            <p className="text-sm text-slate-200 font-medium leading-relaxed">
              {mood.summaryText}
            </p>

            <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
              Calculated deterministically across sample fictional headlines. Neutral thresholds apply within [-0.15, +0.15].
              This heuristic reflects keyword presence, not financial advice or trained predictive intelligence.
            </p>
          </div>

          {/* Right: Segmented Mood Gauge & Count Tiles */}
          <div className="flex flex-col gap-3 min-w-[260px] md:max-w-xs">
            {/* Visual Gauge Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                <span className="text-red-400">Negative (-1.0)</span>
                <span className="text-slate-400">Neutral (0.0)</span>
                <span className="text-emerald-400">Positive (+1.0)</span>
              </div>

              {/* Segmented Bar with Pointer Pin */}
              <div className="relative h-3 w-full bg-[#081511] rounded-full overflow-hidden flex border border-emerald-500/20">
                <div className="w-1/3 bg-red-500/40 border-r border-slate-900" />
                <div className="w-1/3 bg-slate-500/30 border-r border-slate-900" />
                <div className="w-1/3 bg-emerald-500/40" />
              </div>

              {/* Position marker: mapped from [-1, 1] to [0%, 100%] */}
              <div className="relative w-full h-3">
                <div
                  className="absolute top-0 -translate-x-1/2 flex flex-col items-center transition-all duration-500"
                  style={{
                    left: `${Math.max(4, Math.min(96, ((mood.overallScore + 1) / 2) * 100))}%`,
                  }}
                >
                  <div className="w-2.5 h-2.5 bg-emerald-300 rounded-full shadow-[0_0_8px_#10B981] border border-white" />
                </div>
              </div>
            </div>

            {/* Category Breakdown Counters */}
            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div className="p-2 rounded-xl bg-[#091511] border border-emerald-500/15">
                <div className="text-[10px] text-slate-400">Positive</div>
                <div className="text-base font-bold font-heading text-emerald-400">
                  {mood.positiveCount}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-[#091511] border border-emerald-500/15">
                <div className="text-[10px] text-slate-400">Neutral</div>
                <div className="text-base font-bold font-heading text-slate-300">
                  {mood.neutralCount}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-[#091511] border border-emerald-500/15">
                <div className="text-[10px] text-slate-400">Negative</div>
                <div className="text-base font-bold font-heading text-red-400">
                  {mood.negativeCount}
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* 3. CHARTS ROW: DISTRIBUTION + BY-STOCK RANKING */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sentiment Distribution Donut Chart (5 Cols) */}
        <Card hoverable={false} className="lg:col-span-5 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold font-heading text-slate-100">
                Headline Sentiment Distribution
              </h3>
              <DemoBadge text="Sample news" />
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Breakdown of all 40 fictional sample headlines by rule-based polarity
            </p>
          </div>

          <div className="h-56 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distributionData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {distributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="#07100D" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip content={<SentimentChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>

            {/* Center Donut Label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-bold font-heading text-slate-100">
                {mood.totalCount}
              </span>
              <span className="text-[10px] uppercase font-semibold text-slate-400">
                Headlines
              </span>
            </div>
          </div>

          {/* Legend Row */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-emerald-500/10 text-center text-xs">
            {distributionData.map((d) => (
              <div key={d.name} className="flex flex-col items-center">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: d.color }}
                  />
                  <span className="text-slate-300 font-medium">{d.name}</span>
                </div>
                <span className="font-mono text-slate-400 text-[11px]">
                  {d.value} ({d.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Sentiment by Stock Ranking (7 Cols) */}
        <Card hoverable={false} className="lg:col-span-7 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold font-heading text-slate-100">
                Sentiment by Covered Stock
              </h3>
              <span className="text-xs text-slate-400">16 Stocks Ranked</span>
            </div>
            <p className="text-xs text-slate-400 mb-3">
              Average rule-based polarity across covered equities (click to inspect detail)
            </p>
          </div>

          {/* Scrollable Stock List */}
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1 divide-y divide-emerald-500/10">
            {stockSummaries.map((s, idx) => {
              const isPos = s.averageScore > 0.15;
              const isNeg = s.averageScore < -0.15;
              const badgeVariant = isPos ? 'emerald' : isNeg ? 'red' : 'slate';

              return (
                <Link
                  key={s.symbol}
                  to={`/discover/${s.symbol}`}
                  className="pt-2 pb-1 flex items-center justify-between gap-3 group hover:bg-emerald-500/5 px-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-[120px]">
                    <span className="text-xs font-mono text-slate-400 w-4">
                      #{idx + 1}
                    </span>
                    <div>
                      <span className="font-heading font-bold text-sm text-slate-200 group-hover:text-emerald-300 transition-colors">
                        {s.symbol}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        {s.count} {s.count === 1 ? 'headline' : 'headlines'}
                      </span>
                    </div>
                  </div>

                  {/* Micro Count Pills */}
                  <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
                    <span className="text-emerald-400">{s.positiveCount} pos</span>
                    <span>•</span>
                    <span className="text-slate-400">{s.neutralCount} neu</span>
                    <span>•</span>
                    <span className="text-red-400">{s.negativeCount} neg</span>
                  </div>

                  {/* Score & Badge */}
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-mono font-bold ${
                        isPos
                          ? 'text-emerald-400'
                          : isNeg
                          ? 'text-red-400'
                          : 'text-slate-300'
                      }`}
                    >
                      {s.averageScore > 0 ? `+${s.averageScore.toFixed(2)}` : s.averageScore.toFixed(2)}
                    </span>
                    <Badge variant={badgeVariant} size="sm">
                      {s.overallLabel}
                    </Badge>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="pt-3 border-t border-emerald-500/10 flex items-center justify-between text-[11px] text-slate-400">
            <span>Sorted from highest to lowest sentiment score</span>
            <Link
              to="/discover"
              className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
            >
              <span>Explore all stocks</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </Card>
      </div>

      {/* 4. INTERACTIVE "TRY THE ANALYZER" CARD */}
      <Card
        hoverable={false}
        className="p-5 sm:p-6 bg-gradient-to-br from-[#0D1F1A] via-[#091713] to-[#07100D] border-emerald-500/30 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-emerald-500/15">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold font-heading text-slate-100">
                Interactive Sentiment Tester
              </h3>
              <p className="text-xs text-slate-400">
                Type or paste any financial headline to test the deterministic lexicon engine
              </p>
            </div>
          </div>

          <DemoBadge text="Rule-based analyzer" variant="amber" />
        </div>

        {/* Input Textarea & Quick Example Presets */}
        <div className="space-y-2">
          <textarea
            value={analyzerText}
            onChange={(e) => setAnalyzerText(e.target.value)}
            placeholder="Type or paste any financial headline to analyze instantly..."
            rows={2}
            className="w-full p-3.5 rounded-xl text-sm bg-[#07120E] border border-emerald-500/25 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/40 transition-all font-sans"
          />

          {/* Quick Example Triggers */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-slate-400 font-medium">Try an example:</span>
            <button
              onClick={() =>
                setAnalyzerText('Company reports record profit and strong growth')
              }
              className="text-xs px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-all"
            >
              Positive: "record profit and strong growth"
            </button>
            <button
              onClick={() =>
                setAnalyzerText('Regulator opens probe, shares plunge')
              }
              className="text-xs px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 transition-all"
            >
              Negative: "probe, shares plunge"
            </button>
            <button
              onClick={() =>
                setAnalyzerText('No decline in demand reported')
              }
              className="text-xs px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-sky-300 border border-sky-500/30 transition-all"
            >
              Negation: "No decline in demand reported"
            </button>
          </div>
        </div>

        {/* Live Analysis Output Box */}
        <div className="p-4 rounded-xl bg-[#091511] border border-emerald-500/20 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Badge
                variant={
                  analyzerResult.label === 'Positive'
                    ? 'emerald'
                    : analyzerResult.label === 'Negative'
                    ? 'red'
                    : 'slate'
                }
                size="md"
              >
                {analyzerResult.label}
              </Badge>

              <span className="font-mono text-sm font-bold text-slate-200">
                Score: {analyzerResult.score > 0 ? `+${analyzerResult.score.toFixed(2)}` : analyzerResult.score.toFixed(2)}
              </span>

              <Badge variant="slate" size="sm">
                {analyzerResult.confidence} Confidence
              </Badge>
            </div>

            <span className="text-[11px] text-slate-400">
              Matches: <strong className="text-slate-200">{analyzerResult.matchedTerms.length}</strong> terms
            </span>
          </div>

          {/* Plain-English Explanation */}
          <div className="p-2.5 rounded-lg bg-[#080C16] border border-emerald-500/10 text-xs text-slate-300 font-sans leading-relaxed">
            <strong className="text-emerald-400">Explanation: </strong>
            {analyzerExplanation}
          </div>

          {/* Matched Keyword Badges */}
          {analyzerResult.matchedTerms.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-slate-400">Matched Tokens:</span>
              {analyzerResult.matchedTerms.map((t, idx) => (
                <span
                  key={idx}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium ${
                    t.negated
                      ? 'bg-amber-500/20 text-sky-300 border border-sky-500/30 line-through'
                      : t.polarity > 0
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-red-500/20 text-red-300 border border-red-500/30'
                  }`}
                >
                  {t.negated ? `NOT ${t.term}` : t.term} ({t.polarity > 0 ? '+' : ''}{t.polarity * t.weight})
                </span>
              ))}
            </div>
          )}
        </div>

        <p className="text-[11px] text-slate-400 italic">
          Works on English text using a fixed keyword list. It can miss sarcasm, context and unusual phrasing.
        </p>
      </Card>

      {/* 5. FILTER BAR & HEADLINES FEED */}
      <Card hoverable={false} className="p-4 space-y-4">
        {/* Filters Header */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Instant Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder="Search sample headlines, sources, or stock symbols..."
              className="w-full pl-10 pr-4 py-2 rounded-xl text-sm bg-[#091511] border border-emerald-500/20 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/40 transition-all"
            />
          </div>

          {/* Dropdown Filters */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Stock Filter */}
            <select
              value={stockFilter}
              onChange={(e) => updateParam('symbol', e.target.value)}
              className="px-3 py-2 rounded-xl text-xs bg-[#091511] border border-emerald-500/20 text-slate-200 focus:outline-none focus:border-emerald-500/50 cursor-pointer"
            >
              {availableStockSymbols.map((sym) => (
                <option key={sym} value={sym} className="bg-[#0D1322] text-slate-200">
                  {sym === 'All' ? 'All Stocks' : sym}
                </option>
              ))}
            </select>

            {/* Topic Filter */}
            <select
              value={topicFilter}
              onChange={(e) => updateParam('topic', e.target.value)}
              className="px-3 py-2 rounded-xl text-xs bg-[#091511] border border-emerald-500/20 text-slate-200 focus:outline-none focus:border-emerald-500/50 cursor-pointer"
            >
              {topics.map((t) => (
                <option key={t} value={t} className="bg-[#0D1322] text-slate-200">
                  {t === 'All' ? 'All Topics' : t}
                </option>
              ))}
            </select>

            {/* Reset Filters */}
            {hasActiveFilters && (
              <Button
                onClick={handleResetFilters}
                variant="ghost"
                size="sm"
                icon={RotateCcw}
                className="text-slate-400 hover:text-emerald-300"
              >
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Sentiment Pills Bar */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-emerald-500/10 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-slate-400 mr-1 flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Sentiment:
            </span>
            {['All', 'Positive', 'Neutral', 'Negative'].map((cat) => {
              const isSelected = sentimentFilter.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  onClick={() => updateParam('sentiment', cat)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                    isSelected
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                      : 'bg-[#091511] text-slate-400 hover:text-slate-200 border border-emerald-500/15'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <span className="text-xs text-slate-400 font-mono">
            Showing <strong className="text-slate-200">{filteredHeadlines.length}</strong> of{' '}
            <strong className="text-slate-200">{NEWS_HEADLINES.length}</strong> headlines
          </span>
        </div>
      </Card>

      {/* 6. HEADLINES LIST OR EMPTY STATE */}
      {filteredHeadlines.length === 0 ? (
        <EmptyState
          icon={Search}
          featureTag="Filter Reset"
          title="No sample headlines match your filters"
          description="Try broadening your sentiment filter, selecting 'All Stocks', or clearing the search query to inspect other sample items."
          action={
            <Button onClick={handleResetFilters} variant="secondary" size="md">
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredHeadlines.map((item) => {
            const isPos = item.sentiment.label === 'Positive';
            const isNeg = item.sentiment.label === 'Negative';
            const badgeVariant = isPos ? 'emerald' : isNeg ? 'red' : 'slate';

            return (
              <Card
                key={item.id}
                hoverable={true}
                className="p-4 sm:p-5 flex flex-col justify-between gap-3 border-emerald-500/20 group transition-all"
              >
                {/* Top Row: Topic, Stock Links, Source, Published Date */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="slate" size="sm">
                      {item.topic}
                    </Badge>

                    {item.symbols.map((sym) => (
                      <Link
                        key={sym}
                        to={`/discover/${sym}`}
                        className="font-heading font-bold text-xs px-2 py-0.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/20 transition-colors"
                        title={`View ${sym} details`}
                      >
                        {sym}
                      </Link>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-slate-400 text-[11px]">
                    <span className="text-slate-300 font-medium">{item.source}</span>
                    <span>•</span>
                    <span className="font-mono">{formatNewsDate(item.publishedAt)}</span>
                  </div>
                </div>

                {/* Main Headline */}
                <h4 className="text-sm sm:text-base font-semibold text-slate-100 group-hover:text-emerald-200 transition-colors leading-snug">
                  {item.headline}
                </h4>

                {/* Bottom Row: Sentiment Badge, Score, Confidence, Matched Tokens */}
                <div className="pt-3 border-t border-emerald-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant={badgeVariant} size="sm">
                      {item.sentiment.label}
                    </Badge>

                    <span className="font-mono text-xs text-slate-300">
                      Score: {item.sentiment.score > 0 ? `+${item.sentiment.score.toFixed(2)}` : item.sentiment.score.toFixed(2)}
                    </span>

                    <span className="text-[10px] text-slate-400 font-mono">
                      ({item.sentiment.confidence} conf)
                    </span>
                  </div>

                  {/* Matched Keywords Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {item.sentiment.matchedTerms.length === 0 ? (
                      <span className="text-[11px] text-slate-500 italic">
                        No directional keywords
                      </span>
                    ) : (
                      item.sentiment.matchedTerms.map((t, idx) => (
                        <span
                          key={idx}
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            t.negated
                              ? 'bg-amber-500/15 text-sky-300 border border-amber-500/25 line-through'
                              : t.polarity > 0
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/20'
                              : 'bg-red-500/15 text-red-300 border border-red-500/20'
                          }`}
                        >
                          {t.negated ? `NOT(${t.term})` : t.term}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* 7. "HOW THIS WORKS / LIMITATIONS" CARD (COLLAPSIBLE) */}
      <Card hoverable={false} className="p-5 border-emerald-500/25 bg-[#091511]">
        <button
          onClick={() => setShowHowItWorks((prev) => !prev)}
          className="w-full flex items-center justify-between text-left text-sm font-bold font-heading text-slate-200 hover:text-emerald-300 transition-colors"
        >
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-emerald-400" />
            <span>How this rule-based analyzer works & methodology limitations</span>
          </div>
          {showHowItWorks ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {showHowItWorks && (
          <div className="mt-4 pt-3 border-t border-emerald-500/15 space-y-3 text-xs text-slate-300 leading-relaxed">
            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
              <p>
                <strong>Lexicon-based scoring:</strong> Matches text against 40+ curated positive terms and 40+ negative terms with predefined weights (weight 2 for high-impact terms like 'surge', 'record', 'plunge', 'probe'; weight 1 for standard indicators).
              </p>
            </div>

            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
              <p>
                <strong>Simple Negation Handling:</strong> Preceding negators ('no', 'not', 'never', 'without', 'fails to', 'no longer') within a 2-3 word window flip term polarity from negative to positive or vice-versa, avoiding false alarms on phrases like "no decline in demand".
              </p>
            </div>

            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
              <p>
                <strong>Deterministic Thresholds:</strong> Normalized scores range from -1.00 to +1.00. Thresholds are documented and strict: score &gt; 0.15 is classified as Positive, score &lt; -0.15 is Negative, and intermediate scores are Neutral.
              </p>
            </div>

            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
              <p>
                <strong>Fictional Sample Data:</strong> All 40 news headlines in this demo are completely fictional scenarios designed for college project demonstration. They do not represent real news or factual claims about any company.
              </p>
            </div>

            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
              <p>
                <strong>Not Machine Learning:</strong> This analyzer is a pure keyword scorer. It does NOT use transformer models, neural networks, or machine learning. A production deployment would require licensed live news wires, trained contextual NLP models, and rigorous backtesting.
              </p>
            </div>
          </div>
        )}
      </Card>

      {/* 8. FOOTER */}
      <div className="pt-2 text-center text-xs text-slate-500">
        Market data: delayed snapshot • News and finfluencers: sample data • Not financial advice
      </div>
    </div>
  );
}

export default Insights;
