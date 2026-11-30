import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Edit3,
  LogOut,
  Mail,
  Calendar,
  Sparkles,
  RefreshCw,
  ArrowRight,
  Lock,
} from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import { DemoProfileForm } from '../components/profile/DemoProfileForm.jsx';
import { useDemoProfile } from '../hooks/useDemoProfile.js';
import { getProfileInitials, getDashboardTip } from '../lib/demoProfileStore.js';
import { sendWelcomeEmail } from '../lib/welcomeEmail.js';

const RESEND_COOLDOWN_SECONDS = 30;

export function ProfilePage() {
  const navigate = useNavigate();
  const { profile, clearProfile } = useDemoProfile();

  const [isEditing, setIsEditing] = useState(false);
  const [resendFeedback, setResendFeedback] = useState(null);
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleResendWelcome = async () => {
    if (!profile || isResending || cooldown > 0) return;
    setIsResending(true);
    const res = await sendWelcomeEmail({
      name: profile.name,
      email: profile.email,
      experienceLevel: profile.experienceLevel,
    });
    setResendFeedback(res);
    setCooldown(RESEND_COOLDOWN_SECONDS);
    setIsResending(false);
  };

  const handleClearProfile = () => {
    clearProfile();
    setIsEditing(false);
    setResendFeedback(null);
  };

  // No profile saved yet: show "Join INVESTRA" form
  if (!profile) {
    return (
      <div className="max-w-[440px] mx-auto py-6 space-y-6 animate-fade-up">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-[#A3ADC2] hover:text-[#6C9CF5] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
            <span>Back to Dashboard</span>
          </Link>
        </div>

        <Card hoverable={false} className="p-6 sm:p-8 space-y-6 border-[#3C7BEA]/30">
          <div className="space-y-1">
            <h1 className="font-serif text-3xl text-[#F2F5FB] leading-tight tracking-tight">
              Join INVESTRA
            </h1>
            <p className="text-sm text-[#A3ADC2]">
              Set up your investor profile in under a minute.
            </p>
          </div>

          <DemoProfileForm
            mode="create"
            onSuccess={() => navigate('/')}
          />
        </Card>
      </div>
    );
  }

  const initials = getProfileInitials(profile.name);
  const tip = getDashboardTip(profile.experienceLevel);
  const createdLabel = (() => {
    try {
      return new Date(profile.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return 'This session';
    }
  })();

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
            <div className="w-14 h-14 rounded-2xl bg-[#080B12] border border-[#3C7BEA]/40 flex items-center justify-center font-mono font-semibold text-lg text-[#6C9CF5] shadow-[0_0_20px_rgba(21,88,201,0.22)] shrink-0">
              {initials}
            </div>
            <div className="space-y-1 min-w-0">
              <h1 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB] truncate">
                {profile.name}
              </h1>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono uppercase bg-[#1558c9]/20 text-[#6C9CF5] border border-[#3C7BEA]/30">
                  {profile.experienceLevel}
                </span>
                <span className="text-xs text-[#A3ADC2] font-mono truncate">
                  {profile.email}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              className="px-3.5 py-2 rounded-xl glass-2 hover:border-[#3C7BEA]/50 text-[#F2F5FB] text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
              <span>{isEditing ? 'Cancel' : 'Edit profile'}</span>
            </button>

            <button
              type="button"
              onClick={handleClearProfile}
              className="px-3.5 py-2 rounded-xl bg-[#FF5C70]/12 hover:bg-[#FF5C70]/20 border border-[#FF5C70]/30 text-[#FF5C70] text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Reset profile</span>
            </button>
          </div>
        </div>

        {/* Inline Edit Form */}
        {isEditing ? (
          <div className="p-5 rounded-xl glass-2 border border-[#3C7BEA]/30">
            <DemoProfileForm
              mode="edit"
              initialProfile={profile}
              onSuccess={() => setIsEditing(false)}
              onCancel={() => setIsEditing(false)}
            />
          </div>
        ) : (
          <>
            {/* Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-xl glass-1 border border-white/[0.08] space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7690] flex items-center gap-1.5">
                  <Mail className="w-3 h-3 text-[#6C9CF5]" strokeWidth={1.5} />
                  Email
                </span>
                <div className="font-mono text-xs text-[#F2F5FB] truncate">
                  {profile.email}
                </div>
              </div>

              <div className="p-4 rounded-xl glass-1 border border-white/[0.08] space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7690] flex items-center gap-1.5">
                  <Calendar className="w-3 h-3 text-[#6C9CF5]" strokeWidth={1.5} />
                  Saved on this device
                </span>
                <div className="font-mono text-xs text-[#F2F5FB]">
                  {createdLabel}
                </div>
              </div>
            </div>

            {/* Tailored Tip */}
            {tip && (
              <div className="p-4 rounded-xl glass-1 border-l-2 border-l-[#3C7BEA] flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-[#d4ff24] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div className="space-y-0.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#6C9CF5] block">
                    Suggested path for {profile.experienceLevel}
                  </span>
                  <p className="text-xs text-[#F2F5FB] leading-relaxed">{tip}</p>
                </div>
              </div>
            )}

            {/* Welcome Email Resend Section */}
            <div className="p-4 rounded-xl glass-1 border border-white/[0.08] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-medium text-[#F2F5FB] block">
                    Welcome email
                  </span>
                  <span className="text-[11px] text-[#A3ADC2]">
                    Optional welcome message sent via EmailJS when configured on this device.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleResendWelcome}
                  disabled={isResending || cooldown > 0}
                  className="px-3 py-1.5 rounded-xl glass-2 hover:border-[#3C7BEA]/50 text-[#F2F5FB] text-xs font-medium flex items-center gap-1.5 transition-all disabled:opacity-50 self-start sm:self-auto shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} strokeWidth={1.5} />
                  <span>
                    {isResending
                      ? 'Sending...'
                      : cooldown > 0
                      ? `Resend email (${cooldown}s)`
                      : 'Resend email'}
                  </span>
                </button>
              </div>

              {resendFeedback && (
                <div
                  className={`p-2.5 rounded-lg text-xs border ${
                    resendFeedback.status === 'sent'
                      ? 'bg-[#d4ff24]/10 border-[#d4ff24]/25 text-[#d4ff24]'
                      : resendFeedback.status === 'failed'
                      ? 'bg-[#FF5C70]/10 border-[#FF5C70]/25 text-[#FF5C70]'
                      : 'bg-[#1558c9]/15 border-[#3C7BEA]/30 text-[#6C9CF5]'
                  }`}
                >
                  {resendFeedback.status === 'sent'
                    ? `Welcome email sent to ${profile.email}`
                    : resendFeedback.status === 'failed'
                    ? 'Profile saved. Welcome email could not be sent.'
                    : resendFeedback.message}
                </div>
              )}
            </div>
          </>
        )}

        {/* Footer */}
        <div className="pt-2 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-[11px] text-[#6B7690]">
            <Lock className="w-3 h-3 shrink-0" strokeWidth={1.5} />
            <span>Your details stay on this device.</span>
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
