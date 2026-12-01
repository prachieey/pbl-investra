import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Search,
  Loader2,
  TrendingUp,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { STOCKS } from '../../data/stocks.js';
import { apiRequest } from '../../services/apiClient.js';
import { formatINR } from '../../utils/format.js';
import Card from '../ui/Card.jsx';
import DataTag from '../ui/DataTag.jsx';

const SAMPLE_CLAIMS = [
  {
    label: 'High-Risk Hype Tip',
    symbol: 'RELIANCE',
    callDate: '2026-08-10',
    text: 'URGENT!! Guaranteed multibagger alert! Buy RELIANCE right now at 1300, target 2200 in 2 weeks! 100% sure jackpot, do not miss this rocket!',
  },
  {
    label: 'Transparent Educational Call',
    symbol: 'TCS',
    callDate: '2026-08-10',
    text: 'Educational purpose only (SEBI disclaimer: subject to market risk). Watching TCS for a swing buy around 3850 with target 4150 and strict stop loss at 3700 over 3 months.',
  },
];

export function ClaimAnalyzerTab() {
  const [text, setText] = useState('');
  const [symbol, setSymbol] = useState('');
  const [callDate, setCallDate] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleApplySample = (sample) => {
    setText(sample.text);
    setSymbol(sample.symbol);
    setCallDate(sample.callDate);
    setError('');
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Please paste a finfluencer post, tweet, or tip to analyze.');
      return;
    }

    setError('');
    setIsLoading(true);
    try {
      const res = await apiRequest('/api/claims/analyze', {
        method: 'POST',
        body: {
          text: trimmed,
          ...(symbol ? { symbol } : {}),
          ...(callDate ? { callDate } : {}),
        },
      });

      if (!res.ok) {
        setError(res.error || 'Unable to analyze claim right now.');
        setResult(null);
        return;
      }

      setResult(res.data?.analysis || null);
    } finally {
      setIsLoading(false);
    }
  };

  const riskBadgeStyle = (riskLevel) => {
    if (riskLevel === 'High') {
      return 'bg-[#FF5C70]/15 text-[#FF5C70] border-[#FF5C70]/35';
    }
    if (riskLevel === 'Medium') {
      return 'bg-[#F5B84B]/15 text-[#F5B84B] border-[#F5B84B]/35';
    }
    return 'bg-[#d4ff24]/15 text-[#d4ff24] border-[#d4ff24]/35';
  };

  return (
    <div className="space-y-6">
      <Card hoverable={false} className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="font-serif text-lg text-[#F2F5FB] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.6} />
              <span>Finfluencer Claim Analyzer</span>
            </h2>
            <DataTag type="snapshot" label="Rule-Based · Historical Snapshot Check" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {SAMPLE_CLAIMS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => handleApplySample(sample)}
                className="px-2.5 py-1 rounded-lg glass-1 hover:border-[#3C7BEA]/40 text-[11px] font-mono text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
              >
                Try: {sample.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleAnalyze} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="claim-text" className="text-xs text-[#A3ADC2] font-mono">
              Finfluencer Post / Video Caption / Tip Text
            </label>
            <textarea
              id="claim-text"
              rows={4}
              maxLength={3000}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError('');
              }}
              placeholder="Paste any stock tip, tweet, or video claim (e.g. 'Buy RELIANCE at 1380, target 1800 in 2 weeks, guaranteed multibagger!')"
              className="w-full p-3.5 rounded-xl bg-[#080B12] border border-white/[0.08] text-xs text-[#F2F5FB] placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="claim-symbol" className="text-[11px] text-[#A3ADC2] font-mono">
                Optional: Override Stock Symbol (auto-detected if blank)
              </label>
              <select
                id="claim-symbol"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#080B12] border border-white/[0.08] text-xs text-[#F2F5FB] focus:outline-none focus:border-[#3C7BEA]"
              >
                <option value="">Auto-detect from claim text</option>
                {STOCKS.map((st) => (
                  <option key={st.symbol} value={st.symbol}>
                    {st.symbol} — {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="claim-date" className="text-[11px] text-[#A3ADC2] font-mono">
                Optional: Call Date (for historical price verification)
              </label>
              <input
                id="claim-date"
                type="date"
                value={callDate}
                onChange={(e) => setCallDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#080B12] border border-white/[0.08] text-xs text-[#F2F5FB] focus:outline-none focus:border-[#3C7BEA]"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#FF5C70]/10 border border-[#FF5C70]/30 text-xs text-[#FF5C70] flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2.5 rounded-xl bg-[#1558c9]/30 hover:bg-[#1558c9]/45 disabled:opacity-50 border border-[#3C7BEA]/45 text-[#F2F5FB] text-xs font-semibold inline-flex items-center gap-2 transition-all"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#d4ff24]" />
              ) : (
                <Search className="w-4 h-4 text-[#d4ff24]" />
              )}
              <span>{isLoading ? 'Analyzing Claim...' : 'Analyze Claim'}</span>
            </button>
          </div>
        </form>
      </Card>

      {result && (
        <div className="space-y-4 animate-fade-up">
          {/* Top Summary */}
          <Card hoverable={false} className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-mono font-semibold border ${riskBadgeStyle(
                    result.riskLevel
                  )}`}
                >
                  {result.riskLevel} Risk
                </span>
                <span className="text-xs font-mono text-[#A3ADC2]">
                  Transparency Score:{' '}
                  <strong className="text-[#F2F5FB]">{result.transparencyScore}/100</strong>
                </span>
              </div>
              <span className="text-[11px] font-mono text-[#6B7690]">
                Engine: {result.analyzerMode}
              </span>
            </div>

            <p className="text-sm text-[#DDE6FF] leading-relaxed">{result.summary}</p>

            {/* Extracted Claim Details */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="p-3 rounded-xl glass-1 border border-white/[0.06]">
                <p className="text-[10px] font-mono text-[#6B7690] uppercase">Symbol(s)</p>
                <p className="text-xs font-mono font-semibold text-[#F2F5FB] mt-1">
                  {result.extracted.symbols.length > 0
                    ? result.extracted.symbols.join(', ')
                    : 'Not detected'}
                </p>
              </div>
              <div className="p-3 rounded-xl glass-1 border border-white/[0.06]">
                <p className="text-[10px] font-mono text-[#6B7690] uppercase">Action</p>
                <p className="text-xs font-mono font-semibold text-[#F2F5FB] mt-1">
                  {result.extracted.action}
                </p>
              </div>
              <div className="p-3 rounded-xl glass-1 border border-white/[0.06]">
                <p className="text-[10px] font-mono text-[#6B7690] uppercase">Entry / Target</p>
                <p className="text-xs font-mono font-semibold text-[#F2F5FB] mt-1">
                  {result.extracted.entryPrice ? formatINR(result.extracted.entryPrice) : '—'} /{' '}
                  {result.extracted.targetPrice ? formatINR(result.extracted.targetPrice) : '—'}
                </p>
              </div>
              <div className="p-3 rounded-xl glass-1 border border-white/[0.06]">
                <p className="text-[10px] font-mono text-[#6B7690] uppercase">Stop-Loss / Horizon</p>
                <p className="text-xs font-mono font-semibold text-[#F2F5FB] mt-1">
                  {result.extracted.stopLossPrice ? formatINR(result.extracted.stopLossPrice) : 'None'} ·{' '}
                  {result.extracted.timeframe || 'Unspecified'}
                </p>
              </div>
            </div>

            {/* Disclosure Checklist */}
            <div className="flex flex-wrap gap-3 pt-1 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#A3ADC2]">
                {result.signals.hasStopLoss ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#d4ff24]" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-[#FF5C70]" />
                )}
                Stop-Loss {result.signals.hasStopLoss ? 'Mentioned' : 'Missing'}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#A3ADC2]">
                {result.signals.hasRiskDisclosure ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#d4ff24]" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-[#FF5C70]" />
                )}
                Risk / SEBI Disclosure {result.signals.hasRiskDisclosure ? 'Present' : 'Missing'}
              </span>
            </div>
          </Card>

          {/* Red Flags & Hype Words */}
          <Card hoverable={false} className="p-6 space-y-3">
            <h3 className="font-serif text-base text-[#F2F5FB] flex items-center gap-2">
              {result.redFlags.length > 0 ? (
                <AlertTriangle className="w-4 h-4 text-[#F5B84B]" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#d4ff24]" />
              )}
              <span>Detected Red Flags ({result.redFlags.length})</span>
            </h3>

            {result.signals.hypeWords.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {result.signals.hypeWords.map((word) => (
                  <span
                    key={word}
                    className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[#FF5C70]/12 text-[#FF5C70] border border-[#FF5C70]/25"
                  >
                    hype: “{word}”
                  </span>
                ))}
              </div>
            )}

            {result.redFlags.length === 0 ? (
              <p className="text-xs text-[#A3ADC2]">
                No major promotional red flags or missing disclosure warnings were triggered.
              </p>
            ) : (
              <ul className="space-y-2">
                {result.redFlags.map((flag) => (
                  <li
                    key={flag.code}
                    className="p-3 rounded-xl glass-1 border border-white/[0.06] text-xs text-[#DDE6FF] flex items-start gap-2.5"
                  >
                    <span
                      className={`mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono uppercase shrink-0 ${
                        flag.severity === 'high'
                          ? 'bg-[#FF5C70]/15 text-[#FF5C70]'
                          : 'bg-[#F5B84B]/15 text-[#F5B84B]'
                      }`}
                    >
                      {flag.severity}
                    </span>
                    <span>{flag.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Historical Market Data Verification */}
          <Card hoverable={false} className="p-6 space-y-3">
            <h3 className="font-serif text-base text-[#F2F5FB] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#6C9CF5]" />
              <span>Market Data Verification</span>
            </h3>

            {!result.marketContext?.available ? (
              <p className="text-xs text-[#A3ADC2]">{result.marketContext?.reason}</p>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl glass-1 border border-white/[0.06]">
                    <p className="text-[10px] font-mono text-[#6B7690] uppercase">Snapshot Price</p>
                    <p className="text-xs font-mono font-semibold text-[#F2F5FB] mt-1">
                      {formatINR(result.marketContext.currentPrice, true)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl glass-1 border border-white/[0.06]">
                    <p className="text-[10px] font-mono text-[#6B7690] uppercase">52W Range</p>
                    <p className="text-xs font-mono font-semibold text-[#F2F5FB] mt-1">
                      {formatINR(result.marketContext.low52)} – {formatINR(result.marketContext.high52)}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl glass-1 border border-white/[0.06]">
                    <p className="text-[10px] font-mono text-[#6B7690] uppercase">Implied Upside</p>
                    <p className="text-xs font-mono font-semibold text-[#F2F5FB] mt-1">
                      {result.marketContext.impliedUpsidePercent !== null
                        ? `${result.marketContext.impliedUpsidePercent > 0 ? '+' : ''}${result.marketContext.impliedUpsidePercent}%`
                        : '—'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl glass-1 border border-white/[0.06]">
                    <p className="text-[10px] font-mono text-[#6B7690] uppercase">Sector / P/E</p>
                    <p className="text-xs font-mono font-semibold text-[#F2F5FB] mt-1">
                      {result.marketContext.sector} · {result.marketContext.pe ?? '—'}
                    </p>
                  </div>
                </div>

                {result.marketContext.historicalCheck?.evaluable ? (
                  <div className="p-4 rounded-xl bg-[#1558c9]/10 border border-[#3C7BEA]/25 space-y-1.5 text-xs">
                    <p className="font-mono font-semibold text-[#F2F5FB]">
                      Historical Backtest ({result.marketContext.historicalCheck.matchedTradingDate} →{' '}
                      {result.marketContext.historicalCheck.latestDate}):{' '}
                      <span className="text-[#d4ff24]">
                        {result.marketContext.historicalCheck.outcome}
                      </span>
                    </p>
                    <p className="text-[#A3ADC2]">
                      Close on call date:{' '}
                      <strong className="text-[#F2F5FB]">
                        {formatINR(result.marketContext.historicalCheck.priceOnCallDate, true)}
                      </strong>{' '}
                      · Latest close:{' '}
                      <strong className="text-[#F2F5FB]">
                        {formatINR(result.marketContext.historicalCheck.latestClose, true)}
                      </strong>{' '}
                      · Actual return:{' '}
                      <strong
                        className={
                          result.marketContext.historicalCheck.actualReturnPercent >= 0
                            ? 'text-[#d4ff24]'
                            : 'text-[#FF5C70]'
                        }
                      >
                        {result.marketContext.historicalCheck.actualReturnPercent >= 0 ? '+' : ''}
                        {result.marketContext.historicalCheck.actualReturnPercent}%
                      </strong>
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[#6B7690] font-mono">
                    {result.marketContext.historicalCheck?.reason}
                  </p>
                )}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

export default ClaimAnalyzerTab;
