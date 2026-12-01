/**
 * User Profile & Account Settings Page (`src/pages/ProfilePage.jsx`) — Route: `/profile`
 *
 * Purpose:
 *   Protected account settings page where users can:
 *   - View account details, email verification status, and resend verification emails
 *   - Edit display name & investing experience level (`PATCH /api/auth/profile`)
 *   - Change password (`POST /api/auth/change-password`)
 *   - Reset Demo Mode data (when signed in as Demo Account) or log out
 */

import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Edit3,
  LogOut,
  Mail,
  Calendar,
  Sparkles,
  ArrowRight,
  Lock,
  ShieldCheck,
  FlaskConical,
  RotateCcw,
  UserPlus,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import { ExperienceDropdown } from '../components/profile/ExperienceDropdown.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { getUserInitials, getDashboardTip } from '../utils/userConstants.js';

export function ProfilePage() {
  const navigate = useNavigate();
  const {
    user,
    isDemo,
    logout,
    updateProfile,
    changePassword,
    resendVerificationEmail,
    resetDemo,
  } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(user?.name || '');
  const [editExperience, setEditExperience] = useState(user?.experienceLevel || 'Beginner');
  const [editError, setEditError] = useState('');
  const [editSuccess, setEditSuccess] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [demoSaveBlockedNotice, setDemoSaveBlockedNotice] = useState(false);

  const [isChangingPw, setIsChangingPw] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [isSavingPw, setIsSavingPw] = useState(false);

  const [resendState, setResendState] = useState({
    loading: false,
    message: '',
    isError: false,
    cooldown: 0,
    devPath: '',
  });

  const [demoResetDone, setDemoResetDone] = useState(false);

  useEffect(() => {
    if (resendState.cooldown <= 0) return;
    const timer = setInterval(() => {
      setResendState((prev) => ({
        ...prev,
        cooldown: prev.cooldown <= 1 ? 0 : prev.cooldown - 1,
      }));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendState.cooldown]);

  if (!user) return null;

  const initials = getUserInitials(user.name);
  const tip = getDashboardTip(user.experienceLevel);

  const createdLabel = (() => {
    if (isDemo) return 'Simulated Demo Session';
    try {
      return new Date(user.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return 'Active account';
    }
  })();

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const handleStartEditing = () => {
    if (isDemo) {
      setDemoSaveBlockedNotice((prev) => !prev);
      return;
    }
    setEditName(user.name);
    setEditExperience(user.experienceLevel);
    setEditError('');
    setEditSuccess('');
    setIsEditing((prev) => !prev);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (isSavingProfile || isDemo) return;

    const trimmed = editName.trim();
    if (trimmed.length < 2 || trimmed.length > 60) {
      setEditError('Full name must be between 2 and 60 characters.');
      return;
    }

    setEditError('');
    setIsSavingProfile(true);
    const res = await updateProfile({
      name: trimmed,
      experienceLevel: editExperience,
    });
    setIsSavingProfile(false);

    if (!res.ok) {
      setEditError(res.error || 'Could not update profile.');
      return;
    }

    setEditSuccess('Profile saved to your account.');
    setTimeout(() => {
      setIsEditing(false);
      setEditSuccess('');
    }, 900);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (isSavingPw || isDemo) return;

    setPwError('');
    setPwSuccess('');

    if (!currentPassword) {
      setPwError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPwError('New password must be at least 8 characters with a letter and a number.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setIsSavingPw(true);
    const res = await changePassword({ currentPassword, newPassword });
    setIsSavingPw(false);

    if (!res.ok) {
      setPwError(res.error || 'Could not update password.');
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPwSuccess('Password updated securely.');
    setTimeout(() => {
      setIsChangingPw(false);
      setPwSuccess('');
    }, 1200);
  };

  const handleResendVerification = async () => {
    if (isDemo || resendState.loading || resendState.cooldown > 0) return;
    setResendState((prev) => ({ ...prev, loading: true, message: '', isError: false, devPath: '' }));

    const res = await resendVerificationEmail(user.email);
    if (!res.ok) {
      setResendState({
        loading: false,
        message: res.error || 'Could not resend verification email.',
        isError: true,
        cooldown: res.retryAfterSeconds || 0,
        devPath: '',
      });
      return;
    }

    let devPath = '';
    if (res.emailDelivery?.devVerificationUrl) {
      try {
        const u = new URL(res.emailDelivery.devVerificationUrl);
        devPath = `${u.pathname}${u.search}`;
      } catch {
        devPath = '';
      }
    }

    setResendState({
      loading: false,
      message: res.message,
      isError: false,
      cooldown: 30,
      devPath,
    });
  };

  const handleResetDemo = () => {
    resetDemo();
    setDemoResetDone(true);
    setTimeout(() => setDemoResetDone(false), 2000);
  };

  return (
    <div className="max-w-2xl mx-auto py-4 space-y-6 animate-fade-up">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#A3ADC2] hover:text-[#6C9CF5] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
          <span>Back to Dashboard</span>
        </Link>
      </div>

      <Card hoverable={false} className="p-6 sm:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
          <div className="flex items-center gap-4 min-w-0">
            <div
              className={`w-14 h-14 rounded-2xl bg-[#080B12] flex items-center justify-center font-mono font-semibold text-lg shrink-0 ${
                isDemo
                  ? 'border border-[#F5B84B]/45 text-[#F5B84B]'
                  : 'border border-[#3C7BEA]/40 text-[#6C9CF5] shadow-[0_0_20px_rgba(21,88,201,0.22)]'
              }`}
            >
              {isDemo ? 'DM' : initials}
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB] truncate">
                  {user.name}
                </h1>
                {isDemo ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase bg-[#F5B84B]/18 text-[#F5B84B] border border-[#F5B84B]/35">
                    <FlaskConical className="w-3 h-3" strokeWidth={1.75} />
                    <span>Simulated Demo</span>
                  </span>
                ) : user.isEmailVerified ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase bg-[#d4ff24]/12 text-[#d4ff24] border border-[#d4ff24]/30">
                    <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
                    <span>Email Verified</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase bg-[#F5B84B]/15 text-[#F5B84B] border border-[#F5B84B]/35">
                    <AlertTriangle className="w-3 h-3" strokeWidth={1.75} />
                    <span>Unverified Email</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono uppercase bg-[#1558c9]/20 text-[#6C9CF5] border border-[#3C7BEA]/30">
                  {user.experienceLevel}
                </span>
                <span className="text-xs text-[#A3ADC2] font-mono truncate">{user.email}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <button
              type="button"
              onClick={handleStartEditing}
              className="px-3.5 py-2 rounded-xl glass-2 hover:border-[#3C7BEA]/50 text-[#F2F5FB] text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
              <span>{isEditing && !isDemo ? 'Cancel' : 'Edit profile'}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl bg-[#FF5C70]/12 hover:bg-[#FF5C70]/20 border border-[#FF5C70]/30 text-[#FF5C70] text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>{isDemo ? 'Exit Demo' : 'Log out'}</span>
            </button>
          </div>
        </div>

        {/* Demo Mode Specific Callout & Save Personal Info Guard */}
        {isDemo ? (
          <div className="space-y-4">
            {demoSaveBlockedNotice && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-[#1558c9]/15 border border-[#3C7BEA]/40 space-y-2.5"
              >
                <p className="text-xs font-semibold text-[#F2F5FB]">
                  Registration required to save personal account information
                </p>
                <p className="text-xs text-[#A3ADC2] leading-relaxed">
                  Demo Mode uses a simulated guest profile and cannot store personal profile details, passwords, or permanent account settings. Please register an Investra account to save your personal information.
                </p>
                <div>
                  <Link
                    to="/signup"
                    className="px-3.5 py-1.5 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] text-[#030407] text-xs font-semibold inline-flex items-center gap-1.5 transition-all"
                  >
                    <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Register Now</span>
                  </Link>
                </div>
              </div>
            )}

            <div className="p-5 rounded-xl bg-[#F5B84B]/10 border border-[#F5B84B]/30 space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[#F2F5FB]">
                  Simulated Demo Account
                </h2>
                <p className="text-xs text-[#A3ADC2] leading-relaxed">
                  You are exploring Investra with simulated demo positions and watchlist items. Demo activity is strictly isolated from registered user records in MongoDB.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  to="/signup"
                  className="px-4 py-2 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] text-[#030407] text-xs font-semibold inline-flex items-center gap-1.5 transition-all"
                >
                  <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Create Account</span>
                </Link>

                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl glass-2 hover:border-[#3C7BEA]/50 text-[#F2F5FB] text-xs font-medium inline-flex items-center gap-1.5 transition-all"
                >
                  <span>Sign In</span>
                </Link>

                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs text-[#A3ADC2] hover:text-[#F2F5FB] inline-flex items-center gap-1.5 transition-all"
                >
                  {demoResetDone ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#d4ff24]" strokeWidth={1.75} />
                      <span className="text-[#d4ff24]">Demo data reset</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Reset demo data</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : isEditing ? (
          /* Real Authenticated User Edit Form */
          <form
            onSubmit={handleSaveProfile}
            className="p-5 rounded-xl glass-2 border border-[#3C7BEA]/30 space-y-4"
          >
            <h2 className="text-sm font-semibold text-[#F2F5FB]">Update Account Profile</h2>

            {editError && (
              <p className="text-xs text-[#FF5C70]" role="alert">
                {editError}
              </p>
            )}
            {editSuccess && (
              <p className="text-xs text-[#d4ff24]" role="status">
                {editSuccess}
              </p>
            )}

            <div className="space-y-1.5">
              <label htmlFor="profile-edit-name" className="text-xs text-[#A3ADC2] block">
                Full name
              </label>
              <input
                id="profile-edit-name"
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={60}
                required
                className="w-full h-11 px-3.5 rounded-xl bg-white/[0.035] border border-white/[0.08] text-[#F2F5FB] text-sm focus:outline-none focus:border-[#3C7BEA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#A3ADC2] block">Experience level</label>
              <ExperienceDropdown
                value={editExperience}
                onChange={setEditExperience}
                disabled={isSavingProfile}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 rounded-xl text-xs text-[#A3ADC2] hover:text-[#F2F5FB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingProfile}
                className="px-4 py-2 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] text-[#030407] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {isSavingProfile ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save changes</span>
                )}
              </button>
            </div>
          </form>
        ) : (
          /* Real Authenticated Account Details */
          <>
            {/* Email Verification Status Banner when unverified */}
            {!user.isEmailVerified && (
              <div className="p-4 rounded-xl bg-[#F5B84B]/10 border border-[#F5B84B]/35 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[#F5B84B] flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Verify your email address</span>
                    </span>
                    <p className="text-xs text-[#A3ADC2] leading-relaxed">
                      Your account is active, but{' '}
                      <strong className="text-[#F2F5FB] font-mono">{user.email}</strong> has not
                      been verified yet.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={resendState.loading || resendState.cooldown > 0}
                    className="px-3.5 py-2 rounded-xl bg-[#F5B84B]/20 hover:bg-[#F5B84B]/30 border border-[#F5B84B]/40 text-[#F5B84B] hover:text-[#F2F5FB] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0 self-start sm:self-auto"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${resendState.loading ? 'animate-spin' : ''}`}
                      strokeWidth={1.75}
                    />
                    <span>
                      {resendState.loading
                        ? 'Sending...'
                        : resendState.cooldown > 0
                        ? `Resend (${resendState.cooldown}s)`
                        : 'Resend verification email'}
                    </span>
                  </button>
                </div>

                {resendState.message && (
                  <p
                    className={`text-xs leading-relaxed ${
                      resendState.isError ? 'text-[#FF5C70]' : 'text-[#d4ff24]'
                    }`}
                  >
                    {resendState.message}
                  </p>
                )}

                {resendState.devPath && (
                  <Link
                    to={resendState.devPath}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6C9CF5] hover:text-[#F2F5FB]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Open Verification Link (Dev Preview)</span>
                  </Link>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl glass-1 border border-white/[0.08] space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7690] flex items-center gap-1.5">
                  <Mail className="w-3 h-3 text-[#6C9CF5]" strokeWidth={1.5} />
                  Registered Email
                </span>
                <div className="font-mono text-xs text-[#F2F5FB] truncate">{user.email}</div>
              </div>

              <div className="p-4 rounded-xl glass-1 border border-white/[0.08] space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7690] flex items-center gap-1.5">
                  <ShieldCheck className="w-3 h-3 text-[#6C9CF5]" strokeWidth={1.5} />
                  Email Status
                </span>
                <div
                  className={`font-mono text-xs font-medium ${
                    user.isEmailVerified ? 'text-[#d4ff24]' : 'text-[#F5B84B]'
                  }`}
                >
                  {user.isEmailVerified ? 'Verified' : 'Pending Verification'}
                </div>
              </div>

              <div className="p-4 rounded-xl glass-1 border border-white/[0.08] space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7690] flex items-center gap-1.5">
                  <Calendar className="w-3 h-3 text-[#6C9CF5]" strokeWidth={1.5} />
                  Member Since
                </span>
                <div className="font-mono text-xs text-[#F2F5FB]">{createdLabel}</div>
              </div>
            </div>

            {tip && (
              <div className="p-4 rounded-xl glass-1 border-l-2 border-l-[#3C7BEA] flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-[#d4ff24] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div className="space-y-0.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#6C9CF5] block">
                    Suggested path for {user.experienceLevel}
                  </span>
                  <p className="text-xs text-[#F2F5FB] leading-relaxed">{tip}</p>
                </div>
              </div>
            )}

            {/* Security / Change Password Section */}
            <div className="p-4 rounded-xl glass-1 border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-[#F2F5FB] block">
                    Password &amp; Security
                  </span>
                  <span className="text-[11px] text-[#A3ADC2]">
                    Your password is stored as a salted bcrypt hash in MongoDB.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setIsChangingPw((prev) => !prev);
                    setPwError('');
                    setPwSuccess('');
                  }}
                  className="px-3 py-1.5 rounded-xl glass-2 hover:border-[#3C7BEA]/50 text-[#F2F5FB] text-xs font-medium flex items-center gap-1.5 transition-all shrink-0"
                >
                  <Lock className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
                  <span>{isChangingPw ? 'Cancel' : 'Change password'}</span>
                </button>
              </div>

              {isChangingPw && (
                <form
                  onSubmit={handlePasswordSubmit}
                  className="pt-3 border-t border-white/[0.08] space-y-3"
                >
                  {pwError && (
                    <p className="text-xs text-[#FF5C70]" role="alert">
                      {pwError}
                    </p>
                  )}
                  {pwSuccess && (
                    <p className="text-xs text-[#d4ff24]" role="status">
                      {pwSuccess}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      autoComplete="current-password"
                      className="h-10 px-3 rounded-xl bg-white/[0.035] border border-white/[0.08] text-xs text-[#F2F5FB] placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA]"
                    />
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (8+ chars)"
                      autoComplete="new-password"
                      className="h-10 px-3 rounded-xl bg-white/[0.035] border border-white/[0.08] text-xs text-[#F2F5FB] placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA]"
                    />
                    <input
                      type="password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Confirm new password"
                      autoComplete="new-password"
                      className="h-10 px-3 rounded-xl bg-white/[0.035] border border-white/[0.08] text-xs text-[#F2F5FB] placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA]"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingPw}
                      className="px-4 py-1.5 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] text-[#030407] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      {isSavingPw ? 'Updating...' : 'Update password'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}

        {/* Footer */}
        <div className="pt-2 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-[11px] text-[#6B7690]">
            <Lock className="w-3 h-3 shrink-0" strokeWidth={1.5} />
            <span>
              {isDemo
                ? 'Simulated Demo Mode data is isolated locally on this browser.'
                : 'Account, portfolio, watchlist, and journal synced securely with MongoDB.'}
            </span>
          </p>
          <Link
            to="/"
            className="px-4 py-2 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-all"
          >
            <span>Go to dashboard</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default ProfilePage;
