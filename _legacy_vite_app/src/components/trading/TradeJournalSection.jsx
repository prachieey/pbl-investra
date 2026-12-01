import React, { useState, useEffect } from 'react';
import { BookOpen, Plus, Trash2, CheckCircle2, Loader2 } from 'lucide-react';
import { STOCKS } from '../../data/stocks.js';
import { apiRequest } from '../../services/apiClient.js';
import {
  getActiveTradeJournal,
  getWorkspaceMode,
  replaceActiveTradeJournalFromServer,
  setActiveTradeJournal,
  subscribeWorkspace,
} from '../../stores/workspaceManager.js';
import { useAuth } from '../../hooks/useAuth.js';
import Card from '../ui/Card.jsx';
import DataTag from '../ui/DataTag.jsx';

const SENTIMENT_OPTIONS = ['Bullish', 'Neutral', 'Bearish'];

export function TradeJournalSection() {
  const { isDemo } = useAuth();
  const [entries, setEntries] = useState(() => getActiveTradeJournal());
  const [symbol, setSymbol] = useState('TCS');
  const [sentiment, setSentiment] = useState('Bullish');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    return subscribeWorkspace(() => {
      setEntries(getActiveTradeJournal());
    });
  }, []);

  const handleAddEntry = async (e) => {
    e.preventDefault();
    const trimmed = notes.trim();
    if (!trimmed) {
      setError('Please write a brief thesis or execution note before saving.');
      return;
    }
    setError('');
    setStatusMessage('');

    if (getWorkspaceMode() === 'authenticated') {
      setIsSaving(true);
      try {
        const res = await apiRequest('/api/journal', {
          method: 'POST',
          body: {
            symbol: symbol || 'GENERAL',
            sentiment,
            notes: trimmed.slice(0, 600),
          },
        });
        if (!res.ok) {
          setError(res.error || 'Failed to save journal entry.');
          return;
        }
        if (Array.isArray(res.data?.entries)) {
          replaceActiveTradeJournalFromServer(res.data.entries);
          setEntries(res.data.entries);
        }
        setNotes('');
        setStatusMessage('Journal note saved to MongoDB.');
      } finally {
        setIsSaving(false);
      }
      return;
    }

    const newEntry = {
      id: `jrnl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      symbol: symbol || 'GENERAL',
      sentiment,
      notes: trimmed.slice(0, 600),
    };

    const next = [newEntry, ...entries];
    setActiveTradeJournal(next);
    setEntries(next);
    setNotes('');
    setStatusMessage('Journal note saved in Demo Mode.');
  };

  const handleDeleteEntry = async (id) => {
    setError('');
    setStatusMessage('');

    if (getWorkspaceMode() === 'authenticated') {
      const res = await apiRequest(`/api/journal/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        setError(res.error || 'Failed to delete journal entry.');
        return;
      }
      if (Array.isArray(res.data?.entries)) {
        replaceActiveTradeJournalFromServer(res.data.entries);
        setEntries(res.data.entries);
      }
      return;
    }

    const next = entries.filter((item) => item.id !== id);
    setActiveTradeJournal(next);
    setEntries(next);
  };

  return (
    <Card hoverable={false} className="p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3 className="font-serif text-base text-[#F2F5FB] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.5} />
            <span>Trade Journal ({entries.length})</span>
          </h3>
          <DataTag
            type="simulated"
            label={isDemo ? 'Simulated Demo Journal' : 'Private Account Journal'}
          />
        </div>
        <span className="text-[11px] text-[#6B7690] font-mono">
          {isDemo ? 'Stored locally in Demo Mode' : 'Synced to MongoDB'}
        </span>
      </div>

      {/* Add Journal Note Form */}
      <form onSubmit={handleAddEntry} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="journal-symbol" className="text-[11px] text-[#A3ADC2] font-mono">
              Equity / Topic
            </label>
            <select
              id="journal-symbol"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#080B12] border border-white/[0.08] text-xs text-[#F2F5FB] focus:outline-none focus:border-[#3C7BEA]"
            >
              <option value="GENERAL">GENERAL MARKET</option>
              {STOCKS.map((st) => (
                <option key={st.symbol} value={st.symbol}>
                  {st.symbol} — {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="journal-sentiment" className="text-[11px] text-[#A3ADC2] font-mono">
              Conviction Stance
            </label>
            <select
              id="journal-sentiment"
              value={sentiment}
              onChange={(e) => setSentiment(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#080B12] border border-white/[0.08] text-xs text-[#F2F5FB] focus:outline-none focus:border-[#3C7BEA]"
            >
              {SENTIMENT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <textarea
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              if (error) setError('');
            }}
            rows={2}
            maxLength={600}
            placeholder="Document your entry rationale, risk levels, or post-trade reflection..."
            className="w-full p-3 rounded-xl bg-[#080B12] border border-white/[0.08] text-xs text-[#F2F5FB] placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] resize-none"
          />
          {error && (
            <p className="text-xs text-[#FF5C70]" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="min-h-[16px]">
            {statusMessage && (
              <p className="text-xs text-[#d4ff24] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} />
                <span>{statusMessage}</span>
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={isSaving}
            className="px-3.5 py-2 rounded-xl bg-[#1558c9]/25 hover:bg-[#1558c9]/35 disabled:opacity-50 border border-[#3C7BEA]/40 text-[#F2F5FB] text-xs font-semibold inline-flex items-center gap-1.5 transition-all"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 text-[#d4ff24] animate-spin" strokeWidth={2} />
            ) : (
              <Plus className="w-3.5 h-3.5 text-[#d4ff24]" strokeWidth={2} />
            )}
            <span>{isSaving ? 'Saving...' : 'Save Journal Note'}</span>
          </button>
        </div>
      </form>

      {/* Journal Entries List */}
      {entries.length === 0 ? (
        <div className="py-5 text-center text-xs text-[#A3ADC2] font-mono">
          No trade journal entries yet. Record your thesis alongside your paper trades above.
        </div>
      ) : (
        <div className="space-y-2.5">
          {entries.map((entry) => {
            const formattedTime = (() => {
              try {
                return new Date(entry.timestamp).toLocaleString('en-IN', {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });
              } catch {
                return '';
              }
            })();

            const badgeClass =
              entry.sentiment === 'Bullish'
                ? 'bg-[#d4ff24]/15 text-[#d4ff24] border-[#d4ff24]/30'
                : entry.sentiment === 'Bearish'
                ? 'bg-[#FF5C70]/15 text-[#FF5C70] border-[#FF5C70]/30'
                : 'bg-white/[0.06] text-[#A3ADC2] border-white/[0.1]';

            return (
              <div
                key={entry.id}
                className="p-3.5 rounded-xl bg-[#080B12]/80 border border-white/[0.07] flex items-start justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-semibold text-[#6C9CF5]">
                      {entry.symbol}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono border ${badgeClass}`}
                    >
                      {entry.sentiment}
                    </span>
                    <span className="text-[10px] font-mono text-[#6B7690]">{formattedTime}</span>
                  </div>
                  <p className="text-xs text-[#F2F5FB] leading-relaxed break-words">
                    {entry.notes}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteEntry(entry.id)}
                  title="Delete journal note"
                  aria-label="Delete journal note"
                  className="p-1.5 rounded-lg text-[#6B7690] hover:text-[#FF5C70] hover:bg-[#FF5C70]/12 transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default TradeJournalSection;
