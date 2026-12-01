import React, { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import {
  PLATFORMS,
  SPECIALTIES,
  SEBI_STATUSES,
  validateProfile,
} from '../../stores/profileStore.js';
import { DataTag } from '../ui/DataTag.jsx';

const TODAY_STR = new Date().toISOString().split('T')[0];

function ProfileForm({ onClose, onSave, profileToEdit = null }) {
  const [displayName, setDisplayName] = useState(profileToEdit?.displayName || '');
  const [anonymized, setAnonymized] = useState(Boolean(profileToEdit?.anonymized));
  const [platform, setPlatform] = useState(profileToEdit?.platform || 'YouTube');
  const [profileUrl, setProfileUrl] = useState(profileToEdit?.profileUrl || '');
  const [followers, setFollowers] = useState(
    profileToEdit?.followers !== null && profileToEdit?.followers !== undefined
      ? String(profileToEdit.followers)
      : ''
  );
  const [followersAsOf, setFollowersAsOf] = useState(profileToEdit?.followersAsOf || '');
  const [followersSourceNote, setFollowersSourceNote] = useState(profileToEdit?.followersSourceNote || '');
  const [specialty, setSpecialty] = useState(profileToEdit?.specialty || 'Swing');
  const [sebiStatus, setSebiStatus] = useState(profileToEdit?.sebiStatus || 'Not checked');
  const [sebiRegNo, setSebiRegNo] = useState(profileToEdit?.sebiRegNo || '');
  const [sebiCheckedOn, setSebiCheckedOn] = useState(profileToEdit?.sebiCheckedOn || '');
  const [sebiSourceNote, setSebiSourceNote] = useState(profileToEdit?.sebiSourceNote || '');
  const [notes, setNotes] = useState(profileToEdit?.notes || '');
  const [error, setError] = useState(null);

  const todayStr = TODAY_STR;

  const handleSubmit = (e) => {
    e.preventDefault();
    setError(null);

    const data = {
      displayName,
      anonymized,
      platform,
      profileUrl,
      followers: followers.trim() === '' ? null : Number(followers),
      followersAsOf: followersAsOf.trim() || null,
      followersSourceNote,
      specialty,
      sebiStatus,
      sebiRegNo,
      sebiCheckedOn: sebiCheckedOn.trim() || null,
      sebiSourceNote,
      notes,
    };

    const check = validateProfile(data);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    onSave(data);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-xl my-auto glass-3 rounded-2xl border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] flex flex-col max-h-[min(90vh,720px)] overflow-hidden animate-fade-up">
        {/* Subtle top hairline */}
        <div className="h-[1px] bg-gradient-to-r from-transparent via-[#3C7BEA]/60 to-transparent" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06] bg-[#080B12]/75 shrink-0">
          <div>
            <h3 className="font-serif text-lg text-[#F2F5FB]">
              {profileToEdit ? 'Edit Public Creator Profile' : 'Add Public Creator Profile'}
            </h3>
            <p className="text-xs text-[#A3ADC2]">
              User-entered from public sources · unverified by this app
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#A3ADC2] hover:text-[#F2F5FB] hover:bg-white/[0.05] transition-colors"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Content / Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0 overscroll-contain">
          {/* Important Guideline Alert */}
          <div className="p-3.5 rounded-xl glass-1 border border-white/[0.06] flex items-start gap-2.5 text-xs text-[#F2F5FB]">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#F5B84B] mt-0.5" strokeWidth={1.5} />
            <div>
              <strong className="block font-medium text-[#F5B84B]">Factual Disclosure Requirement:</strong>
              Do not enter subjective opinions or unproven claims. Enter strictly factual data visible on public profiles.
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#FF5C70]/10 border border-[#FF5C70]/20 text-[#FF5C70] text-xs flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF5C70] shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Row 1: Display Name & Anonymized Checkbox */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-medium text-[#A3ADC2]">
                Creator Display Name <span className="text-[#FF5C70]">*</span>
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. MarketMaven or Anonymized Tag"
                required
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 font-mono"
              />
            </div>

            <div className="flex items-center sm:pt-6">
              <label className="flex items-center gap-2 text-xs text-[#F2F5FB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonymized}
                  onChange={(e) => setAnonymized(e.target.checked)}
                  className="w-4 h-4 rounded bg-[#080B12] border-white/20 text-[#d4ff24] focus:ring-[#3C7BEA]"
                />
                <span>Anonymized alias</span>
              </label>
            </div>
          </div>

          {/* Row 2: Platform & Profile URL */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A3ADC2]">Primary Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p} className="bg-[#080B12] text-[#F2F5FB]">
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-medium text-[#A3ADC2]">
                Public URL <span className="text-[#FF5C70]">*</span>
              </label>
              <input
                type="url"
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                placeholder="https://youtube.com/@handle"
                required
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 font-mono"
              />
            </div>
          </div>

          {/* Row 3: Followers, As Of, Specialty */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A3ADC2]">Follower Count</label>
              <input
                type="number"
                min="0"
                step="1"
                value={followers}
                onChange={(e) => setFollowers(e.target.value)}
                placeholder="e.g. 250000"
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-medium text-[#A3ADC2]">Count As Of</label>
                <button
                  type="button"
                  onClick={() => setFollowersAsOf(todayStr)}
                  className="text-[10px] text-[#6C9CF5] hover:underline font-mono"
                >
                  Today
                </button>
              </div>
              <input
                type="date"
                value={followersAsOf}
                onChange={(e) => setFollowersAsOf(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A3ADC2]">Trading Specialty</label>
              <select
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
              >
                {SPECIALTIES.map((s) => (
                  <option key={s} value={s} className="bg-[#080B12] text-[#F2F5FB]">
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Followers Source Note (optional) */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#A3ADC2]">Followers Source Note (optional)</label>
            <input
              type="text"
              value={followersSourceNote}
              onChange={(e) => setFollowersSourceNote(e.target.value)}
              placeholder="e.g. As visible on YouTube channel page"
              className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
            />
          </div>

          {/* SEBI Compliance Section */}
          <div className="p-3.5 rounded-xl glass-2 border border-white/[0.06] space-y-3">
            <span className="text-xs font-medium text-[#F2F5FB] block">
              SEBI Registration Information
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#A3ADC2]">Status Disclosure</label>
                <select
                  value={sebiStatus}
                  onChange={(e) => setSebiStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
                >
                  {SEBI_STATUSES.map((st) => (
                    <option key={st} value={st} className="bg-[#080B12] text-[#F2F5FB]">
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {sebiStatus.startsWith('Registered') && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#A3ADC2]">
                    SEBI Reg Number <span className="text-[#FF5C70]">*</span>
                  </label>
                  <input
                    type="text"
                    value={sebiRegNo}
                    onChange={(e) => setSebiRegNo(e.target.value)}
                    placeholder="e.g. INH000001234"
                    className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 font-mono"
                  />
                </div>
              )}
            </div>

            {sebiStatus !== 'Not checked' && (
              <>
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-medium text-[#A3ADC2]">SEBI Registry Checked On</label>
                    <button
                      type="button"
                      onClick={() => setSebiCheckedOn(todayStr)}
                      className="text-[10px] text-[#6C9CF5] hover:underline font-mono"
                    >
                      Today
                    </button>
                  </div>
                  <input
                    type="date"
                    value={sebiCheckedOn}
                    onChange={(e) => setSebiCheckedOn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#A3ADC2]">SEBI Search Source Note (optional)</label>
                  <input
                    type="text"
                    value={sebiSourceNote}
                    onChange={(e) => setSebiSourceNote(e.target.value)}
                    placeholder="e.g. Searched under Research Analysts directory on sebi.gov.in"
                    className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
                  />
                </div>
              </>
            )}
          </div>

          {/* Notes (max 200) */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-medium text-[#A3ADC2]">Public Profile Notes (max 200 chars)</label>
              <span className={`text-[10px] font-mono ${notes.length > 200 ? 'text-[#FF5C70]' : 'text-[#6B7690]'}`}>
                {notes.length}/200
              </span>
            </div>
            <textarea
              rows={2}
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Factual public observations only. No accusations or subjective opinions."
              className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-between border-t border-white/[0.06]">
            <DataTag type="sample" label="Local persistence" />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg text-xs text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-xs transition-all shadow-[0_2px_14px_rgba(212,255,36,0.22)]"
              >
                {profileToEdit ? 'Save Changes' : 'Save Profile'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ProfileModal({ isOpen, onClose, onSave, profileToEdit = null }) {
  if (!isOpen) return null;
  return (
    <ProfileForm
      key={profileToEdit?.id || 'new'}
      onClose={onClose}
      onSave={onSave}
      profileToEdit={profileToEdit}
    />
  );
}
