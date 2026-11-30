import React, { useState, useMemo } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { STOCKS } from '../../data/stocks.js';
import { validateCallPrices } from '../../lib/callEvaluator.js';
import { getProfiles, getProfileDisplayName, isValidHttpUrl } from '../../lib/profileStore.js';
import { DataTag } from '../ui/DataTag.jsx';

function CallForm({
  onClose,
  onSave,
  callToEdit = null,
  preselectedProfileId = null,
}) {
  const profiles = useMemo(() => getProfiles(), []);

  const [symbol, setSymbol] = useState(callToEdit?.symbol || 'RELIANCE');
  const selectedStock = useMemo(() => STOCKS.find((s) => s.symbol === symbol), [symbol]);

  // Available trading dates from selected stock history
  const historyDates = useMemo(() => {
    if (!selectedStock || !Array.isArray(selectedStock.history)) return [];
    return selectedStock.history.map((h) => h.isoDate || h.date);
  }, [selectedStock]);

  const minDate = historyDates.length > 0 ? historyDates[0] : '';
  const maxDate = historyDates.length > 0 ? historyDates[historyDates.length - 1] : '';

  const defaultDate = historyDates.length > 0 ? historyDates[Math.max(0, historyDates.length - 20)] : '';

  const [profileId, setProfileId] = useState(
    callToEdit?.profileId || preselectedProfileId || (profiles[0]?.id ?? '')
  );
  const [action, setAction] = useState(callToEdit?.action || 'BUY');
  const [callDate, setCallDate] = useState(callToEdit?.callDate || defaultDate);
  const [entryPrice, setEntryPrice] = useState(
    callToEdit?.entryPrice !== undefined ? String(callToEdit.entryPrice) : ''
  );
  const [targetPrice, setTargetPrice] = useState(
    callToEdit?.targetPrice !== undefined ? String(callToEdit.targetPrice) : ''
  );
  const [stopLossPrice, setStopLossPrice] = useState(
    callToEdit?.stopLossPrice !== undefined ? String(callToEdit.stopLossPrice) : ''
  );
  const [sourceUrl, setSourceUrl] = useState(callToEdit?.sourceUrl || '');
  const [notes, setNotes] = useState(callToEdit?.notes || '');
  const [error, setError] = useState(null);

  // When symbol or callDate changes on a new call, suggest entry price from history close
  const handleDateOrSymbolChange = (newSymbol, newDate) => {
    const stock = STOCKS.find((s) => s.symbol === newSymbol);
    if (stock && Array.isArray(stock.history)) {
      const day = stock.history.find((h) => (h.isoDate || h.date) === newDate);
      if (day && day.close) {
        setEntryPrice(String(day.close));
        if (action === 'BUY') {
          setTargetPrice(String(Math.round(day.close * 1.05 * 10) / 10));
          setStopLossPrice(String(Math.round(day.close * 0.95 * 10) / 10));
        } else {
          setTargetPrice(String(Math.round(day.close * 0.95 * 10) / 10));
          setStopLossPrice(String(Math.round(day.close * 1.05 * 10) / 10));
        }
      }
    }
  };

  const handleActionChange = (newAction) => {
    setAction(newAction);
    const entry = Number(entryPrice);
    if (entry > 0) {
      if (newAction === 'BUY') {
        setTargetPrice(String(Math.round(entry * 1.05 * 10) / 10));
        setStopLossPrice(String(Math.round(entry * 0.95 * 10) / 10));
      } else {
        setTargetPrice(String(Math.round(entry * 0.95 * 10) / 10));
        setStopLossPrice(String(Math.round(entry * 1.05 * 10) / 10));
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError(null);

    if (!profileId) {
      setError('Please select a creator profile or create one first.');
      return;
    }

    if (!isValidHttpUrl(sourceUrl)) {
      setError('A valid public source URL (http/https) is required.');
      return;
    }

    const priceCheck = validateCallPrices(action, entryPrice, targetPrice, stopLossPrice);
    if (!priceCheck.valid) {
      setError(priceCheck.error);
      return;
    }

    onSave({
      profileId,
      symbol,
      action,
      callDate,
      entryPrice: Number(entryPrice),
      targetPrice: Number(targetPrice),
      stopLossPrice: Number(stopLossPrice),
      sourceUrl,
      notes,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-xl my-auto glass-3 rounded-2xl border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] flex flex-col max-h-[min(90vh,720px)] overflow-hidden animate-fade-up">
        {/* Subtle top hairline */}
        <div className="h-[1px] bg-gradient-to-r from-transparent via-[#2BD48D]/40 to-transparent" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06] bg-[#0A100D]/60 shrink-0">
          <div>
            <h3 className="font-serif text-lg text-[#EDEFE9]">
              {callToEdit ? 'Edit Public Call Entry' : 'Record New Public Call'}
            </h3>
            <p className="text-xs text-[#9AA59E]">
              Evaluated deterministically against real daily market closes
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9AA59E] hover:text-[#EDEFE9] hover:bg-white/[0.05] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Content / Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0 overscroll-contain">
          {error && (
            <div className="p-3 rounded-xl bg-[#F0716B]/10 border border-[#F0716B]/20 text-[#F0716B] text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {/* Row 1: Profile Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#9AA59E]">
              Creator Profile <span className="text-[#F0716B]">*</span>
            </label>
            <select
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50"
            >
              {profiles.length === 0 ? (
                <option value="">No profiles found. Create a profile first.</option>
              ) : (
                profiles.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#0A100D] text-[#EDEFE9]">
                    {getProfileDisplayName(p, profiles)} ({p.platform})
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Row 2: Symbol & Action */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#9AA59E]">
                NSE Symbol <span className="text-[#F0716B]">*</span>
              </label>
              <select
                value={symbol}
                onChange={(e) => {
                  const newSym = e.target.value;
                  setSymbol(newSym);
                  handleDateOrSymbolChange(newSym, callDate);
                }}
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 font-mono"
              >
                {STOCKS.map((s) => (
                  <option key={s.symbol} value={s.symbol} className="bg-[#0A100D] text-[#EDEFE9]">
                    {s.symbol} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#9AA59E]">
                Direction / Action <span className="text-[#F0716B]">*</span>
              </label>
              <div className="grid grid-cols-2 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs font-mono">
                <button
                  type="button"
                  onClick={() => handleActionChange('BUY')}
                  className={`py-1.5 rounded-lg transition-all ${
                    action === 'BUY'
                      ? 'bg-[#2BD48D]/20 text-[#2BD48D] font-semibold'
                      : 'text-[#9AA59E] hover:text-[#EDEFE9]'
                  }`}
                >
                  BUY / LONG
                </button>
                <button
                  type="button"
                  onClick={() => handleActionChange('SELL')}
                  className={`py-1.5 rounded-lg transition-all ${
                    action === 'SELL'
                      ? 'bg-[#F0716B]/20 text-[#F0716B] font-semibold'
                      : 'text-[#9AA59E] hover:text-[#EDEFE9]'
                  }`}
                >
                  SELL / SHORT
                </button>
              </div>
            </div>
          </div>

          {/* Row 3: Call Date */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <label className="font-medium text-[#9AA59E]">
                Call Date (within 90D session snapshot) <span className="text-[#F0716B]">*</span>
              </label>
              {minDate && maxDate && (
                <span className="text-[10px] text-[#66726B] font-mono">
                  Available: {minDate} to {maxDate}
                </span>
              )}
            </div>
            <input
              type="date"
              min={minDate}
              max={maxDate}
              value={callDate}
              onChange={(e) => {
                const newDate = e.target.value;
                setCallDate(newDate);
                handleDateOrSymbolChange(symbol, newDate);
              }}
              className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 font-mono"
              required
            />
          </div>

          {/* Row 4: Price Grid */}
          <div className="p-3.5 rounded-xl glass-2 border border-white/[0.06] space-y-3">
            <span className="text-xs font-medium text-[#EDEFE9] block">
              Price Specification ({action})
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#9AA59E]">
                  Entry Price (₹) <span className="text-[#F0716B]">*</span>
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0.01"
                  value={entryPrice}
                  onChange={(e) => setEntryPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-1.5 rounded-lg glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 font-mono"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#9AA59E]">
                  Target (₹) <span className="text-[#F0716B]">*</span>
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0.01"
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-1.5 rounded-lg glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 font-mono"
                  required
                />
                <span className="text-[10px] text-[#66726B] block font-mono">
                  {action === 'BUY' ? 'Must be > Entry' : 'Must be < Entry'}
                </span>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#9AA59E]">
                  Stop-Loss (₹) <span className="text-[#F0716B]">*</span>
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0.01"
                  value={stopLossPrice}
                  onChange={(e) => setStopLossPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-1.5 rounded-lg glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 font-mono"
                  required
                />
                <span className="text-[10px] text-[#66726B] block font-mono">
                  {action === 'BUY' ? 'Must be < Entry' : 'Must be > Entry'}
                </span>
              </div>
            </div>
          </div>

          {/* Source URL */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#9AA59E]">
              Public Source URL <span className="text-[#F0716B]">*</span>
            </label>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=... or tweet link"
              className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 font-mono"
              required
            />
            <p className="text-[11px] text-[#66726B]">
              Direct link to publicly accessible post, video, or stream containing this call.
            </p>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-medium text-[#9AA59E]">Context Notes (optional)</label>
              <span className={`text-[10px] font-mono ${notes.length > 200 ? 'text-[#F0716B]' : 'text-[#66726B]'}`}>
                {notes.length}/200
              </span>
            </div>
            <textarea
              rows={2}
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Breakout setup mentioned in public market commentary."
              className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-between border-t border-white/[0.06]">
            <DataTag type="snapshot" label="Snapshot price evaluation" />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg text-xs text-[#9AA59E] hover:text-[#EDEFE9] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={profiles.length === 0}
                className="px-4 py-2 rounded-xl bg-[#2BD48D] hover:bg-[#34E098] disabled:opacity-50 text-[#060A08] font-semibold text-xs transition-all shadow-[0_2px_12px_rgba(43,212,141,0.25)]"
              >
                {callToEdit ? 'Save Changes' : 'Record Call'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CallModal({
  isOpen,
  onClose,
  onSave,
  callToEdit = null,
  preselectedProfileId = null,
}) {
  if (!isOpen) return null;
  return (
    <CallForm
      key={callToEdit?.id || preselectedProfileId || 'new'}
      onClose={onClose}
      onSave={onSave}
      callToEdit={callToEdit}
      preselectedProfileId={preselectedProfileId}
    />
  );
}
