import React, { useState } from 'react';
import { X, AlertTriangle, Shield } from 'lucide-react';
import {
  PLATFORMS,
  SPECIALTIES,
  SEBI_STATUSES,
  validateProfile,
} from '../../lib/profileStore.js';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl overflow-y-auto">
      <div className="relative w-full max-w-xl my-8 bg-gradient-to-b from-[#14151C] to-[#0A0B0F] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-[#07080B]/70">
          <div>
            <h3 className="text-lg font-bold font-heading text-slate-100">
              {profileToEdit ? 'Edit Public Profile' : 'Add Public Profile'}
            </h3>
            <p className="text-xs text-slate-400">
              User-entered from public sources • unverified by this app
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content / Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          {/* Important Guideline Alert */}
          <div className="p-3.5 rounded-xl bg-[#00F2FE]/10 border border-[#00F2FE]/30 flex items-start gap-2.5 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#00F2FE] mt-0.5" />
            <div>
              <strong className="block font-semibold text-amber-300">Honesty & Safety Rule:</strong>
              Do not enter accusations or opinions. Enter only facts visible on public pages.
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-[#FF3366]/15 border border-[#FF3366]/30 text-[#FF3366] text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Display Name & Anonymize */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-slate-300">
                Display Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Channel or creator public name"
                className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
                required
              />
            </div>
            <div className="flex items-center gap-2 pb-2">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonymized}
                  onChange={(e) => setAnonymized(e.target.checked)}
                  className="rounded bg-[#050507] border-white/20 text-[#00F2FE] focus:ring-0"
                />
                <span>Anonymize</span>
              </label>
            </div>
          </div>
          {anonymized && (
            <p className="text-[11px] text-slate-400 italic">
              When anonymized, this profile will appear as &quot;Finfluencer A / B / C&quot; on directories.
            </p>
          )}

          {/* Platform & Profile URL */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300">Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-slate-300">
                Profile URL <span className="text-rose-400">*</span>
              </label>
              <input
                type="url"
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
                required
              />
            </div>
          </div>

          {/* Followers & As-Of Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300">Followers Count</label>
              <input
                type="number"
                min="0"
                step="1"
                value={followers}
                onChange={(e) => setFollowers(e.target.value)}
                placeholder="e.g. 250000"
                className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300">Followers As-of Date</label>
              <input
                type="date"
                max={todayStr}
                value={followersAsOf}
                onChange={(e) => setFollowersAsOf(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300">Followers Source Note (optional)</label>
            <input
              type="text"
              value={followersSourceNote}
              onChange={(e) => setFollowersSourceNote(e.target.value)}
              placeholder="e.g. Public channel subscriber count banner"
              className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
            />
          </div>

          {/* Specialty */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300">Primary Trading Specialty</label>
            <select
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
            >
              {SPECIALTIES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* SEBI Section */}
          <div className="p-4 rounded-xl bg-[#0B0C10] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#00F2FE]" />
                SEBI Registration Disclosure
              </span>
              <a
                href="https://www.sebi.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-[#00F2FE] hover:underline"
              >
                Verify on SEBI website &rarr;
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">SEBI Search Status</label>
                <select
                  value={sebiStatus}
                  onChange={(e) => setSebiStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
                >
                  {SEBI_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>

              {sebiStatus !== 'Not checked' && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-300">
                    Checked On Date <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    max={todayStr}
                    value={sebiCheckedOn}
                    onChange={(e) => setSebiCheckedOn(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
                    required
                  />
                </div>
              )}
            </div>

            {sebiStatus === 'Registered' && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">SEBI Registration Number (optional)</label>
                <input
                  type="text"
                  value={sebiRegNo}
                  onChange={(e) => setSebiRegNo(e.target.value)}
                  placeholder="e.g. INH00000..."
                  className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
                />
              </div>
            )}

            {sebiStatus === 'Not found on SEBI search' && (
              <p className="text-[11px] text-slate-400 bg-black/40 p-2.5 rounded-lg border border-white/10">
                Notice: &quot;Not found&quot; reflects user search on public portal as of date; it does not by itself imply any violation.
              </p>
            )}

            {sebiStatus !== 'Not checked' && (
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">SEBI Search Source Note (optional)</label>
                <input
                  type="text"
                  value={sebiSourceNote}
                  onChange={(e) => setSebiSourceNote(e.target.value)}
                  placeholder="e.g. Searched under Research Analysts directory"
                  className="w-full px-3 py-2 rounded-lg bg-[#050507] border border-white/10 text-white text-sm focus:outline-none focus:border-white/40"
                />
              </div>
            )}
          </div>

          {/* Notes (max 200) */}
          <div className="space-y-1">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-300">Public Profile Notes (max 200 chars)</label>
              <span className={`text-[10px] ${notes.length > 200 ? 'text-[#FF3366]' : 'text-slate-500'}`}>
                {notes.length}/200
              </span>
            </div>
            <textarea
              rows={2}
              maxLength={200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Factual public observations only. No accusations or opinions."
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
              className="px-5 py-2 rounded-lg bg-white text-black font-extrabold hover:bg-slate-100 text-sm shadow-[0_2px_14px_rgba(255,255,255,0.35)] transition-all scale-[1.02]"
            >
              {profileToEdit ? 'Save Changes' : 'Save Profile'}
            </button>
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
