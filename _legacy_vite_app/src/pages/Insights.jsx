/**
 * AI Insights & Sentiment Analysis Page (`src/pages/Insights.jsx`) — Route: `/insights`
 *
 * Purpose:
 *   Demonstrates INVESTRA AI's transparent, deterministic financial sentiment engine:
 *   - Market mood donut chart & breakdown across sample NSE financial headlines (`data/news.js`)
 *   - Interactive "Try Sentiment Analyzer" playground powered by `utils/sentiment.js`
 *     (keyword lexicon + negation handling + intensifiers, NOT an opaque black-box ML model)
 */

import React, { useState, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  HelpCircle,
  Sparkles,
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
} from '../utils/sentiment.js';

import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { DataTag } from '../components/ui/DataTag.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

// Refined glass Recharts tooltip for distribution chart
function SentimentChartTooltip({ active, payload }) {
  if (active && payload && payload.length) {
    const data = payload[0];
    return (
      <div className="glass-3 border border-white/[0.1] px-3 py-2 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.7)] text-xs">
        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: data.payload.color }}
          />
          <span className="font-mono text-xs font-semibold text-[#F2F5FB]">{data.name}</span>
        </div>
        <div className="mt-1 text-[#A3ADC2] font-mono text-[11px]">
          {data.value} headlines ({data.payload.percentage}%)
        </div>
      </div>
    );
  }
  return null;
}

// Explicit sample date label so fictional sample headlines never contradict the real snapshot date
function formatNewsDate(isoDateStr) {
  const d = new Date(isoDateStr);
  const formatted = d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  return `Sample · ${formatted}`;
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
      return 'Neutral: No directional financial keywords matched in the deterministic lexicon.';
    }

    const descriptions = analyzerResult.matchedTerms.map((t) => {
      if (t.negated) {
        return `"${t.term}" (weight ${t.weight}, inverted by negator)`;
      }
      const dir = t.polarity > 0 ? '+' : '-';
      const intens = t.intensified ? ' ×1.5 intensifier' : '';
      return `"${t.term}" (${dir}${t.weight}${intens})`;
    });

    return `${analyzerResult.label} sentiment because: ${descriptions.join(', ')}.`;
  }, [analyzerResult]);

  // Chart Data for Distribution Donut
  const distributionData = useMemo(() => {
    const total = mood.totalCount || 1;
    return [
      {
        name: 'Positive',
        value: mood.positiveCount,
        percentage: Math.round((mood.positiveCount / total) * 100),
        color: '#d4ff24',
      },
      {
        name: 'Neutral',
        value: mood.neutralCount,
        percentage: Math.round((mood.neutralCount / total) * 100),
        color: '#8A94AB',
      },
      {
        name: 'Negative',
        value: mood.negativeCount,
        percentage: Math.round((mood.negativeCount / total) * 100),
        color: '#FF5C70',
      },
    ];
  }, [mood]);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* 1. PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB]">
              AI Market Insights
            </h1>
            <DataTag type="sample" label="Sample headlines · Rule-based NLP" />
          </div>
          <p className="text-xs text-[#A3ADC2]">
            Deterministic keyword sentiment scoring across sample news headlines · Not machine learning
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs text-[#A3ADC2]">
          <span className="px-2.5 py-1 rounded-lg glass-1 border border-white/[0.06]">
            40 Sample Headlines
          </span>
          <span className="px-2.5 py-1 rounded-lg glass-1 border border-white/[0.06]">
            16 Large-Cap Equities
          </span>
        </div>
      </div>

      {/* 2. MARKET MOOD CARD */}
      <Card
        hoverable={false}
        className="p-6 relative overflow-hidden"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Left: Overall Mood Score & Templated Sentence */}
          <div className="space-y-3 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono uppercase tracking-wider text-[#A3ADC2]">
                Simulated Market Mood Index
              </span>
              <DataTag type="rule-based" label="Score = Heuristic" />
            </div>

            <div className="flex items-baseline gap-3">
              <span className="font-serif text-4xl sm:text-5xl text-[#F2F5FB] tabular-nums">
                {mood.overallScore > 0 ? `+${mood.overallScore.toFixed(2)}` : mood.overallScore.toFixed(2)}
              </span>
              <span
                className={`text-xs px-2.5 py-0.5 rounded font-mono font-medium ${
                  mood.label === 'Positive'
                    ? 'bg-[#d4ff24]/15 text-[#d4ff24]'
                    : mood.label === 'Negative'
                    ? 'bg-[#FF5C70]/15 text-[#FF5C70]'
                    : 'bg-white/[0.08] text-[#A3ADC2]'
                }`}
              >
                {mood.label}
              </span>
            </div>

            <p className="text-sm text-[#F2F5FB] font-medium leading-relaxed">
              {mood.summaryText}
            </p>

            <p className="text-xs text-[#A3ADC2] leading-relaxed max-w-2xl font-normal">
              Calculated deterministically across sample fictional headlines. Neutral thresholds apply within [-0.15, +0.15].
              Reflects keyword presence in demo data; not predictive financial intelligence.
            </p>
          </div>

          {/* Right: Segmented Mood Gauge & Count Tiles */}
          <div className="flex flex-col gap-3 min-w-[260px] md:max-w-xs">
            {/* Visual Gauge Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-[11px] font-mono text-[#A3ADC2]">
                <span className="text-[#FF5C70]">Negative (-1.0)</span>
                <span className="text-[#A3ADC2]">Neutral (0.0)</span>
                <span className="text-[#d4ff24]">Positive (+1.0)</span>
              </div>

              {/* Segmented Bar with Pointer Pin */}
              <div className="relative h-2 w-full bg-white/[0.06] rounded-full overflow-hidden flex">
                <div className="w-1/3 bg-[#FF5C70]/30 border-r border-[#030407]" />
                <div className="w-1/3 bg-white/[0.1] border-r border-[#030407]" />
                <div className="w-1/3 bg-[#d4ff24]/30" />
              </div>

              {/* Position marker: mapped from [-1, 1] to [0%, 100%] */}
              <div className="relative w-full h-2">
                <div
                  className="absolute top-0 -translate-x-1/2 flex flex-col items-center transition-all duration-500"
                  style={{
                    left: `${Math.max(4, Math.min(96, ((mood.overallScore + 1) / 2) * 100))}%`,
                  }}
                >
                  <div className="w-2.5 h-2.5 bg-[#F2F5FB] rounded-full shadow-[0_0_10px_rgba(21,88,201,0.6)] border-2 border-[#3C7BEA]" />
                </div>
              </div>
            </div>

            {/* Category Breakdown Counters */}
            <div className="grid grid-cols-3 gap-2 pt-2 text-center font-mono">
              <div className="p-2.5 rounded-xl glass-1 border border-white/[0.06]">
                <div className="text-[10px] text-[#A3ADC2]">Positive</div>
                <div className="text-base font-semibold text-[#d4ff24]">
                  {mood.positiveCount}
                </div>
              </div>
              <div className="p-2.5 rounded-xl glass-1 border border-white/[0.06]">
                <div className="text-[10px] text-[#A3ADC2]">Neutral</div>
                <div className="text-base font-semibold text-[#F2F5FB]">
                  {mood.neutralCount}
                </div>
              </div>
              <div className="p-2.5 rounded-xl glass-1 border border-white/[0.06]">
                <div className="text-[10px] text-[#A3ADC2]">Negative</div>
                <div className="text-base font-semibold text-[#FF5C70]">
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
        <Card hoverable={false} className="lg:col-span-5 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-serif text-lg text-[#F2F5FB]">
                Headline Sentiment Distribution
              </h2>
              <DataTag type="sample" label="Sample news" />
            </div>
            <p className="text-xs text-[#A3ADC2] mb-4">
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
                  innerRadius={60}
                  outerRadius={82}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {distributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="#030407" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip content={<SentimentChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>

            {/* Center Donut Label */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="font-serif text-3xl text-[#F2F5FB]">
                {mood.totalCount}
              </span>
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#A3ADC2]">
                Headlines
              </span>
            </div>
          </div>

          {/* Legend Row */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/[0.06] text-center text-xs">
            {distributionData.map((d) => (
              <div key={d.name} className="flex flex-col items-center">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: d.color }}
                  />
                  <span className="text-[#F2F5FB] font-medium">{d.name}</span>
                </div>
                <span className="font-mono text-[#A3ADC2] text-[11px]">
                  {d.value} ({d.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Sentiment by Stock Ranking (7 Cols) */}
        <Card hoverable={false} className="lg:col-span-7 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-serif text-lg text-[#F2F5FB]">
                Sentiment by Covered Equity
              </h2>
              <span className="text-xs text-[#A3ADC2] font-mono">16 Equities Ranked</span>
            </div>
            <p className="text-xs text-[#A3ADC2] mb-3">
              Average deterministic polarity across covered equities (click to inspect stock detail)
            </p>
          </div>

          {/* Scrollable Stock List */}
          <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1 divide-y divide-white/[0.04]">
            {stockSummaries.map((s, idx) => {
              const isPos = s.averageScore > 0.15;
              const isNeg = s.averageScore < -0.15;

              return (
                <Link
                  key={s.symbol}
                  to={`/discover/${s.symbol}`}
                  className="pt-2 pb-1.5 flex items-center justify-between gap-3 group hover:bg-[#1558c9]/[0.06] px-2.5 rounded-xl transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-[120px]">
                    <span className="text-xs font-mono text-[#6B7690] w-4">
                      #{idx + 1}
                    </span>
                    <div>
                      <span className="font-mono text-xs font-semibold text-[#F2F5FB] group-hover:text-[#6C9CF5] transition-colors">
                        {s.symbol}
                      </span>
                      <span className="text-[10px] text-[#A3ADC2] block">
                        {s.count} {s.count === 1 ? 'headline' : 'headlines'}
                      </span>
                    </div>
                  </div>

                  {/* Micro Count Pills */}
                  <div className="hidden sm:flex items-center gap-2 text-[10px] font-mono text-[#A3ADC2]">
                    <span className="text-[#d4ff24]">{s.positiveCount} pos</span>
                    <span className="text-[#6B7690]">·</span>
                    <span className="text-[#F2F5FB]">{s.neutralCount} neu</span>
                    <span className="text-[#6B7690]">·</span>
                    <span className="text-[#FF5C70]">{s.negativeCount} neg</span>
                  </div>

                  {/* Score & Badge */}
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-mono font-medium ${
                        isPos
                          ? 'text-[#d4ff24]'
                          : isNeg
                          ? 'text-[#FF5C70]'
                          : 'text-[#F2F5FB]'
                      }`}
                    >
                      {s.averageScore > 0 ? `+${s.averageScore.toFixed(2)}` : s.averageScore.toFixed(2)}
                    </span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                        isPos
                          ? 'bg-[#d4ff24]/15 text-[#d4ff24]'
                          : isNeg
                          ? 'bg-[#FF5C70]/15 text-[#FF5C70]'
                          : 'bg-white/[0.06] text-[#A3ADC2]'
                      }`}
                    >
                      {s.overallLabel}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#A3ADC2]">
            <span>Ranked by deterministic polarity score</span>
            <Link
              to="/discover"
              className="text-[#6C9CF5] hover:text-[#F2F5FB] flex items-center gap-1 transition-colors"
            >
              <span>Explore all stocks</span>
              <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
            </Link>
          </div>
        </Card>
      </div>

      {/* 4. INTERACTIVE "TRY THE ANALYZER" CARD */}
      <Card
        hoverable={false}
        className="p-6 space-y-4 border-l-2 border-l-[#3C7BEA]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1558c9]/18 border border-[#3C7BEA]/30 flex items-center justify-center text-[#6C9CF5]">
              <Sparkles className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="font-serif text-lg text-[#F2F5FB]">
                Interactive Sentiment Tester
              </h2>
              <p className="text-xs text-[#A3ADC2]">
                Test custom headlines against the deterministic keyword lexicon engine
              </p>
            </div>
          </div>

          <DataTag type="rule-based" label="Rule-based analyzer" />
        </div>

        {/* Input Textarea & Quick Example Presets */}
        <div className="space-y-2.5">
          <textarea
            value={analyzerText}
            onChange={(e) => setAnalyzerText(e.target.value)}
            placeholder="Type or paste any financial headline to analyze instantly..."
            rows={2}
            className="w-full p-3.5 rounded-xl text-xs sm:text-sm glass-1 border border-white/[0.08] text-[#F2F5FB] placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all font-sans"
          />

          {/* Quick Example Triggers */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-[#A3ADC2] font-mono">Presets:</span>
            <button
              onClick={() =>
                setAnalyzerText('Company reports record profit and strong growth')
              }
              className="text-xs px-2.5 py-1 rounded-lg glass-1 hover:border-[#d4ff24]/30 text-[#d4ff24] transition-all font-mono"
            >
              Positive: "record profit and strong growth"
            </button>
            <button
              onClick={() =>
                setAnalyzerText('Regulator opens probe, shares plunge')
              }
              className="text-xs px-2.5 py-1 rounded-lg glass-1 hover:border-[#FF5C70]/30 text-[#FF5C70] transition-all font-mono"
            >
              Negative: "probe, shares plunge"
            </button>
            <button
              onClick={() =>
                setAnalyzerText('No decline in demand reported')
              }
              className="text-xs px-2.5 py-1 rounded-lg glass-1 hover:border-[#F5B84B]/30 text-[#F5B84B] transition-all font-mono"
            >
              Negation: "No decline in demand reported"
            </button>
          </div>
        </div>

        {/* Live Analysis Output Box */}
        <div className="p-4 rounded-xl glass-2 border border-white/[0.06] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`text-xs font-mono font-medium px-2 py-0.5 rounded ${
                  analyzerResult.label === 'Positive'
                    ? 'bg-[#d4ff24]/15 text-[#d4ff24]'
                    : analyzerResult.label === 'Negative'
                    ? 'bg-[#FF5C70]/15 text-[#FF5C70]'
                    : 'bg-white/[0.06] text-[#A3ADC2]'
                }`}
              >
                {analyzerResult.label}
              </span>

              <span className="font-mono text-xs font-semibold text-[#F2F5FB]">
                Score: {analyzerResult.score > 0 ? `+${analyzerResult.score.toFixed(2)}` : analyzerResult.score.toFixed(2)}
              </span>

              <span className="text-[10px] text-[#A3ADC2] font-mono">
                {analyzerResult.confidence} Confidence
              </span>
            </div>

            <span className="text-[11px] text-[#A3ADC2] font-mono">
              Matches: <strong className="text-[#F2F5FB] font-medium">{analyzerResult.matchedTerms.length}</strong> terms
            </span>
          </div>

          {/* Plain-English Explanation */}
          <div className="p-3 rounded-lg bg-black/30 border border-white/[0.04] text-xs text-[#F2F5FB] leading-relaxed">
            <strong className="text-[#6C9CF5] font-medium">Evaluation: </strong>
            {analyzerExplanation}
          </div>

          {/* Matched Keyword Badges */}
          {analyzerResult.matchedTerms.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-[#6B7690] font-mono">Matched tokens:</span>
              {analyzerResult.matchedTerms.map((t, idx) => (
                <span
                  key={idx}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono ${
                    t.negated
                      ? 'bg-[#F5B84B]/15 text-[#F5B84B] line-through'
                      : t.polarity > 0
                      ? 'bg-[#d4ff24]/10 text-[#d4ff24]'
                      : 'bg-[#FF5C70]/10 text-[#FF5C70]'
                  }`}
                >
                  {t.negated ? `NOT ${t.term}` : t.term} ({t.polarity > 0 ? '+' : ''}{t.polarity * t.weight})
                </span>
              ))}
            </div>
          )}
        </div>

        <p className="text-[11px] text-[#6B7690] italic font-mono">
          Operates deterministically over English text using a curated financial lexicon. Does not infer context or sarcasm.
        </p>
      </Card>

      {/* 5. FILTER BAR & HEADLINES FEED */}
      <Card hoverable={false} className="p-4 space-y-4">
        {/* Filters Header */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Instant Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B7690] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder="Search sample headlines, sources, or stock symbols..."
              className="w-full pl-10 pr-4 py-2 rounded-xl text-xs glass-1 border border-white/[0.08] text-[#F2F5FB] placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all font-mono"
            />
          </div>

          {/* Dropdown Filters */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {/* Stock Filter */}
            <select
              value={stockFilter}
              onChange={(e) => updateParam('symbol', e.target.value)}
              className="px-3 py-2 rounded-xl text-xs glass-1 border border-white/[0.08] text-[#F2F5FB] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 cursor-pointer"
            >
              {availableStockSymbols.map((sym) => (
                <option key={sym} value={sym} className="bg-[#080B12] text-[#F2F5FB]">
                  {sym === 'All' ? 'All Equities' : sym}
                </option>
              ))}
            </select>

            {/* Topic Filter */}
            <select
              value={topicFilter}
              onChange={(e) => updateParam('topic', e.target.value)}
              className="px-3 py-2 rounded-xl text-xs glass-1 border border-white/[0.08] text-[#F2F5FB] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 cursor-pointer"
            >
              {topics.map((t) => (
                <option key={t} value={t} className="bg-[#080B12] text-[#F2F5FB]">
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
                className="text-[#A3ADC2] hover:text-[#F2F5FB]"
              >
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Sentiment Segmented Filter Bar */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.06] flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-[#A3ADC2] mr-1 flex items-center gap-1 font-mono">
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
              Sentiment:
            </span>
            <div className="flex items-center p-1 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs">
              {['All', 'Positive', 'Neutral', 'Negative'].map((cat) => {
                const isSelected = sentimentFilter.toLowerCase() === cat.toLowerCase();
                return (
                  <button
                    key={cat}
                    onClick={() => updateParam('sentiment', cat)}
                    className={`px-3 py-1 rounded-lg text-xs font-mono transition-all ${
                      isSelected
                        ? 'bg-[#1558c9]/22 text-[#F2F5FB] border border-[#3C7BEA]/35 shadow-sm'
                        : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <span className="text-xs text-[#A3ADC2] font-mono">
            Showing <strong className="text-[#F2F5FB] font-medium">{filteredHeadlines.length}</strong> of{' '}
            <strong className="text-[#F2F5FB] font-medium">{NEWS_HEADLINES.length}</strong> headlines
          </span>
        </div>
      </Card>

      {/* 6. HEADLINES LIST OR EMPTY STATE */}
      {filteredHeadlines.length === 0 ? (
        <EmptyState
          icon={Search}
          featureTag="Filter Reset"
          title="No sample headlines match your filters"
          description="Try broadening your sentiment filter, selecting 'All Equities', or clearing the search query to inspect other sample items."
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
            const borderRule = isPos
              ? 'border-l-2 border-l-[#d4ff24]'
              : isNeg
              ? 'border-l-2 border-l-[#FF5C70]'
              : 'border-l-2 border-l-[#6B7690]';

            return (
              <Card
                key={item.id}
                hoverable={true}
                className={`p-5 flex flex-col justify-between gap-3 ${borderRule} group transition-all`}
              >
                {/* Top Row: Topic, Stock Links, Source, Published Date */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/[0.05] text-[#A3ADC2]">
                      {item.topic}
                    </span>

                    {item.symbols.map((sym) => (
                      <Link
                        key={sym}
                        to={`/discover/${sym}`}
                        className="font-mono text-xs px-2 py-0.5 rounded-lg bg-white/[0.04] hover:bg-[#1558c9]/18 text-[#F2F5FB] hover:text-[#6C9CF5] border border-white/[0.06] transition-colors"
                        title={`View ${sym} details`}
                      >
                        {sym}
                      </Link>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-[#A3ADC2] text-[11px] font-mono">
                    <span className="text-[#F2F5FB]">{item.source}</span>
                    <span className="text-[#6B7690]">·</span>
                    <span>{formatNewsDate(item.publishedAt)}</span>
                  </div>
                </div>

                {/* Main Headline */}
                <h3 className="text-sm sm:text-base font-normal text-[#F2F5FB] group-hover:text-[#6C9CF5] transition-colors leading-snug">
                  {item.headline}
                </h3>

                {/* Bottom Row: Sentiment Badge, Score, Confidence, Matched Tokens */}
                <div className="pt-3 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                        isPos
                          ? 'bg-[#d4ff24]/15 text-[#d4ff24]'
                          : isNeg
                          ? 'bg-[#FF5C70]/15 text-[#FF5C70]'
                          : 'bg-white/[0.06] text-[#A3ADC2]'
                      }`}
                    >
                      {item.sentiment.label}
                    </span>

                    <span className="font-mono text-xs text-[#F2F5FB]">
                      Score: {item.sentiment.score > 0 ? `+${item.sentiment.score.toFixed(2)}` : item.sentiment.score.toFixed(2)}
                    </span>

                    <span className="text-[10px] text-[#6B7690] font-mono">
                      ({item.sentiment.confidence} conf)
                    </span>
                  </div>

                  {/* Matched Keywords Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {item.sentiment.matchedTerms.length === 0 ? (
                      <span className="text-[11px] text-[#6B7690] italic font-mono">
                        No directional terms
                      </span>
                    ) : (
                      item.sentiment.matchedTerms.map((t, idx) => (
                        <span
                          key={idx}
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            t.negated
                              ? 'bg-[#F5B84B]/15 text-[#F5B84B] line-through'
                              : t.polarity > 0
                              ? 'bg-[#d4ff24]/10 text-[#d4ff24]'
                              : 'bg-[#FF5C70]/10 text-[#FF5C70]'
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

      {/* 7. "HOW THIS WORKS / LIMITATIONS" CARD */}
      <Card hoverable={false} className="p-5">
        <button
          onClick={() => setShowHowItWorks((prev) => !prev)}
          className="w-full flex items-center justify-between text-left text-sm font-medium text-[#F2F5FB] hover:text-[#6C9CF5] transition-colors"
        >
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.5} />
            <span>How this rule-based analyzer works &amp; methodology limitations</span>
          </div>
          {showHowItWorks ? (
            <ChevronUp className="w-4 h-4 text-[#A3ADC2]" strokeWidth={1.5} />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#A3ADC2]" strokeWidth={1.5} />
          )}
        </button>

        {showHowItWorks && (
          <div className="mt-4 pt-3 border-t border-white/[0.06] space-y-3 text-xs text-[#A3ADC2] leading-relaxed">
            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3C7BEA] mt-1.5 shrink-0" />
              <p>
                <strong className="text-[#F2F5FB]">Lexicon-based scoring:</strong> Matches text against 40+ curated positive terms and 40+ negative terms with predefined weights (weight 2 for high-impact terms like 'surge', 'record', 'plunge', 'probe'; weight 1 for standard indicators).
              </p>
            </div>

            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3C7BEA] mt-1.5 shrink-0" />
              <p>
                <strong className="text-[#F2F5FB]">Simple Negation Handling:</strong> Preceding negators ('no', 'not', 'never', 'without', 'fails to', 'no longer') within a 2-3 word window flip term polarity from negative to positive or vice-versa, avoiding false alarms on phrases like "no decline in demand".
              </p>
            </div>

            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3C7BEA] mt-1.5 shrink-0" />
              <p>
                <strong className="text-[#F2F5FB]">Deterministic Thresholds:</strong> Normalized scores range from -1.00 to +1.00. Thresholds are documented and strict: score &gt; 0.15 is classified as Positive, score &lt; -0.15 is Negative, and intermediate scores are Neutral.
              </p>
            </div>

            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3C7BEA] mt-1.5 shrink-0" />
              <p>
                <strong className="text-[#F2F5FB]">Fictional Sample Data:</strong> All 40 news headlines in this demo are completely fictional scenarios designed for college project demonstration. They do not represent real news or factual claims about any company.
              </p>
            </div>

            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3C7BEA] mt-1.5 shrink-0" />
              <p>
                <strong className="text-[#F2F5FB]">Not Machine Learning:</strong> This analyzer is a pure keyword scorer. It does NOT use transformer models, neural networks, or machine learning. A production deployment would require licensed live news wires, trained contextual NLP models, and rigorous backtesting.
              </p>
            </div>
          </div>
        )}
      </Card>

      {/* 8. FOOTER */}
      <div className="p-3.5 rounded-xl glass-1 border border-white/[0.06] text-center text-xs text-[#A3ADC2]">
        Market data: delayed snapshot · News and finfluencers: sample data · Educational decision support · Not financial advice
      </div>
    </div>
  );
}

export default Insights;
