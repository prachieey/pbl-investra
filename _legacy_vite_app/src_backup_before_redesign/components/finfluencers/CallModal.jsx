import React, { useState, useMemo } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { STOCKS } from '../../data/stocks.js';
import { validateCallPrices } from '../../lib/callEvaluator.js';
import { getProfiles, getProfileDisplayName, isValidHttpUrl } from '../../lib/profileStore.js';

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
        // Also suggest default target and stop-loss based on action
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl overflow-y-auto">
      <div className="relative w-full max-w-xl my-8 bg-gradient-to-b from-[#14151C] to-[#0A0B0F] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#07080B]/70">
          <div>
            <h3 className="text-lg font-bold font-heading text-slate-100">
              {callToEdit ? 'Edit Tracked Call' : 'Record New Public Call'}
            </h3>
            <p className="text-xs text-slate-400">
              User-entered from public sources • Evaluated against snapshot closes
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-lg bg-[#FF3366]/15 border border-[#FF3366]/30 text-[#FF3366] text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Profile Selector */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300">
              Creator Profile <span className="text-rose-400">*</span>
            </label>
            {profiles.length === 0 ? (
              <div className="p-3 rounded-lg bg-[#00F2FE]/10 border border-[#00F2FE]/30 text-xs text-amber-200">
                No profiles exist yet. Please add a profile on the Profiles tab before recording a call.
              </div>
            ) : (
              <select
                value={profileId}
                onChange={(e) => setProfileId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
                required
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {getProfileDisplayName(p, profiles)} ({p.platform})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Symbol & Action */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300">NSE Stock Symbol</label>
              <select
                value={symbol}
                onChange={(e) => {
                  setSymbol(e.target.value);
                  handleDateOrSymbolChange(e.target.value, callDate);
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40 font-mono"
              >
                {STOCKS.map((s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.symbol} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300">Call Action</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleActionChange('BUY')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                    action === 'BUY'
                      ? 'bg-[#00F5A0] text-black shadow-[0_2px_14px_rgba(0,245,160,0.35)] scale-[1.02]'
                      : 'bg-[#050507] text-slate-400 border border-white/10 hover:text-white'
                  }`}
                >
                  BUY / LONG
                </button>
                <button
                  type="button"
                  onClick={() => handleActionChange('SELL')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                    action === 'SELL'
                      ? 'bg-[#FF3366] text-white shadow-[0_2px_14px_rgba(255,51,102,0.35)] scale-[1.02]'
                      : 'bg-[#050507] text-slate-400 border border-white/10 hover:text-white'
                  }`}
                >
                  SELL / SHORT
                </button>
              </div>
            </div>
          </div>

          {/* Call Date */}
          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-300">
                Call Date <span className="text-rose-400">*</span>
              </label>
              <span className="text-[10px] text-slate-500 font-mono">
                History: {minDate} to {maxDate}
              </span>
            </div>
            <input
              type="date"
              value={callDate}
              min={minDate}
              max={maxDate}
              onChange={(e) => {
                setCallDate(e.target.value);
                handleDateOrSymbolChange(symbol, e.target.value);
              }}
              className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40 font-mono"
              required
            />
            <p className="text-[11px] text-slate-400">
              Selecting a date auto-suggests that day&apos;s closing price as entry. Calls outside history will be recorded as &quot;Not evaluable&quot;.
            </p>
          </div>

          {/* Price Trio: Entry, Target, Stop-Loss */}
          <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10 space-y-3">
            <span className="text-xs font-bold text-slate-200 block">
              Price Thresholds (INR)
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400">
                  Entry Price (₹) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0.01"
                  value={entryPrice}
                  onChange={(e) => setEntryPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40 font-mono"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400">
                  Target Price (₹) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0.01"
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40 font-mono"
                  required
                />
                <span className="text-[10px] text-slate-500 block">
                  {action === 'BUY' ? 'Must be > Entry' : 'Must be < Entry'}
                </span>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-400">
                  Stop-Loss (₹) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0.01"
                  value={stopLossPrice}
                  onChange={(e) => setStopLossPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40 font-mono"
                  required
                />
                <span className="text-[10px] text-slate-500 block">
                  {action === 'BUY' ? 'Must be < Entry' : 'Must be > Entry'}
                </span>
              </div>
            </div>
          </div>

          {/* Source URL */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300">
              Public Source URL <span className="text-rose-400">*</span>
            </label>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=... or tweet link"
              className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
              required
            />
            <p className="text-[11px] text-slate-500">
              Link to the specific publicly accessible video, post, or thread containing the call.
            </p>
          </div>

          {/* Notes */}
          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-300">Call Context Notes (optional)</label>
              <span className={`text-[10px] ${notes.length > 200 ? 'text-[#FF3366]' : 'text-slate-500'}`}>
                {notes.length}/200
              </span>
            </div>
            <textarea
              rows={2}
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Breakout setup mentioned in weekly market recap video."
              className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 border border-white/10 text-sm font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={profiles.length === 0}
              className="px-5 py-2 rounded-lg bg-white text-black font-extrabold hover:bg-slate-100 disabled:opacity-50 text-sm shadow-[0_2px_14px_rgba(255,255,255,0.35)] transition-all scale-[1.02]"
            >
              {callToEdit ? 'Save Changes' : 'Record Call'}
            </button>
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
