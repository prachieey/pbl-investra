import React, { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import {
  PLATFORMS,
  SPECIALTIES,
  SEBI_STATUSES,
  validateProfile,
} from '../../lib/profileStore.js';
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
        <div className="h-[1px] bg-gradient-to-r from-transparent via-[#2BD48D]/40 to-transparent" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06] bg-[#0A100D]/60 shrink-0">
          <div>
            <h3 className="font-serif text-lg text-[#EDEFE9]">
              {profileToEdit ? 'Edit Public Creator Profile' : 'Add Public Creator Profile'}
            </h3>
            <p className="text-xs text-[#9AA59E]">
              User-entered from public sources · unverified by this app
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
          {/* Important Guideline Alert */}
          <div className="p-3.5 rounded-xl glass-1 border border-white/[0.06] flex items-start gap-2.5 text-xs text-[#EDEFE9]">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#D6B98A] mt-0.5" strokeWidth={1.5} />
            <div>
              <strong className="block font-medium text-[#D6B98A]">Factual Disclosure Requirement:</strong>
              Do not enter subjective opinions or unproven claims. Enter strictly factual data visible on public profiles.
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[#F0716B]/10 border border-[#F0716B]/20 text-[#F0716B] text-xs flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F0716B] shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Row 1: Display Name & Anonymized Checkbox */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-medium text-[#9AA59E]">
                Creator Display Name <span className="text-[#F0716B]">*</span>
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. MarketMaven or Anonymized Tag"
                required
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 focus:ring-1 focus:ring-[#2BD48D]/20 font-mono"
              />
            </div>

            <div className="flex items-center sm:pt-6">
              <label className="flex items-center gap-2 text-xs text-[#EDEFE9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonymized}
                  onChange={(e) => setAnonymized(e.target.checked)}
                  className="w-4 h-4 rounded bg-[#0A100D] border-white/20 text-[#2BD48D] focus:ring-[#2BD48D]"
                />
                <span>Anonymized alias</span>
              </label>
            </div>
          </div>

          {/* Row 2: Platform & Profile URL */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#9AA59E]">Primary Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p} className="bg-[#0A100D] text-[#EDEFE9]">
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-medium text-[#9AA59E]">
                Public URL <span className="text-[#F0716B]">*</span>
              </label>
              <input
                type="url"
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                placeholder="https://youtube.com/@handle"
                required
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 focus:ring-1 focus:ring-[#2BD48D]/20 font-mono"
              />
            </div>
          </div>

          {/* Row 3: Followers, As Of, Specialty */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#9AA59E]">Follower Count</label>
              <input
                type="number"
                min="0"
                step="1"
                value={followers}
                onChange={(e) => setFollowers(e.target.value)}
                placeholder="e.g. 250000"
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-medium text-[#9AA59E]">Count As Of</label>
                <button
                  type="button"
                  onClick={() => setFollowersAsOf(todayStr)}
                  className="text-[10px] text-[#2BD48D] hover:underline font-mono"
                >
                  Today
                </button>
              </div>
              <input
                type="date"
                value={followersAsOf}
                onChange={(e) => setFollowersAsOf(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#9AA59E]">Trading Specialty</label>
              <select
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50"
              >
                {SPECIALTIES.map((s) => (
                  <option key={s} value={s} className="bg-[#0A100D] text-[#EDEFE9]">
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Followers Source Note (optional) */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#9AA59E]">Followers Source Note (optional)</label>
            <input
              type="text"
              value={followersSourceNote}
              onChange={(e) => setFollowersSourceNote(e.target.value)}
              placeholder="e.g. As visible on YouTube channel page"
              className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50"
            />
          </div>

          {/* SEBI Compliance Section */}
          <div className="p-3.5 rounded-xl glass-2 border border-white/[0.06] space-y-3">
            <span className="text-xs font-medium text-[#EDEFE9] block">
              SEBI Registration Information
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#9AA59E]">Status Disclosure</label>
                <select
                  value={sebiStatus}
                  onChange={(e) => setSebiStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50"
                >
                  {SEBI_STATUSES.map((st) => (
                    <option key={st} value={st} className="bg-[#0A100D] text-[#EDEFE9]">
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {sebiStatus.startsWith('Registered') && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#9AA59E]">
                    SEBI Reg Number <span className="text-[#F0716B]">*</span>
                  </label>
                  <input
                    type="text"
                    value={sebiRegNo}
                    onChange={(e) => setSebiRegNo(e.target.value)}
                    placeholder="e.g. INH000001234"
                    className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 font-mono"
                  />
                </div>
              )}
            </div>

            {sebiStatus !== 'Not checked' && (
              <>
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-medium text-[#9AA59E]">SEBI Registry Checked On</label>
                    <button
                      type="button"
                      onClick={() => setSebiCheckedOn(todayStr)}
                      className="text-[10px] text-[#2BD48D] hover:underline font-mono"
                    >
                      Today
                    </button>
                  </div>
                  <input
                    type="date"
                    value={sebiCheckedOn}
                    onChange={(e) => setSebiCheckedOn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#9AA59E]">SEBI Search Source Note (optional)</label>
                  <input
                    type="text"
                    value={sebiSourceNote}
                    onChange={(e) => setSebiSourceNote(e.target.value)}
                    placeholder="e.g. Searched under Research Analysts directory on sebi.gov.in"
                    className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50"
                  />
                </div>
              </>
            )}
          </div>

          {/* Notes (max 200) */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="text-xs font-medium text-[#9AA59E]">Public Profile Notes (max 200 chars)</label>
              <span className={`text-[10px] font-mono ${notes.length > 200 ? 'text-[#F0716B]' : 'text-[#66726B]'}`}>
                {notes.length}/200
              </span>
            </div>
            <textarea
              rows={2}
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Factual public observations only. No accusations or subjective opinions."
              className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-between border-t border-white/[0.06]">
            <DataTag type="sample" label="Local persistence" />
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
                className="px-4 py-2 rounded-xl bg-[#2BD48D] hover:bg-[#34E098] text-[#060A08] font-semibold text-xs transition-all shadow-[0_2px_12px_rgba(43,212,141,0.25)]"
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
