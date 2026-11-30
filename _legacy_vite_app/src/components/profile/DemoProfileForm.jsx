import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  ArrowRight,
  Loader2,
  CheckCircle2,
  RefreshCw,
  Lock,
} from 'lucide-react';
import { useDemoProfile } from '../../hooks/useDemoProfile.js';
import { validateDemoProfile } from '../../lib/demoProfileStore.js';
import { sendWelcomeEmail } from '../../lib/welcomeEmail.js';
import { ExperienceDropdown } from './ExperienceDropdown.jsx';

const RESEND_COOLDOWN_SECONDS = 30;

export function DemoProfileForm({
  mode = 'create', // 'create' | 'edit'
  initialProfile = null,
  onSuccess,
  onCancel,
}) {
  const navigate = useNavigate();
  const { saveProfile } = useDemoProfile();

  const [name, setName] = useState(initialProfile?.name || '');
  const [email, setEmail] = useState(initialProfile?.email || '');
  const [experienceLevel, setExperienceLevel] = useState(initialProfile?.experienceLevel || '');
  const [acceptedDisclaimer, setAcceptedDisclaimer] = useState(mode === 'edit');

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedProfile, setSavedProfile] = useState(null);
  const [emailFeedback, setEmailFeedback] = useState(null); // { status, message }
  const [cooldown, setCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);

  // Strict ref guard against rapid double-click submit
  const submittingRef = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const check = validateDemoProfile({
      name,
      email,
      experienceLevel,
      acceptedDisclaimer,
      requireDisclaimer: true,
    });

    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);

    // 1. Save profile first — email failure never blocks profile creation
    const saveRes = saveProfile({
      name,
      email,
      experienceLevel,
      acceptedDisclaimer,
      requireDisclaimer: true,
    });

    if (!saveRes.ok) {
      setErrors(saveRes.errors || { form: 'Could not save profile.' });
      submittingRef.current = false;
      setIsSubmitting(false);
      return;
    }

    setSavedProfile(saveRes.profile);

    // 2. If editing an existing profile, finish cleanly
    if (mode === 'edit') {
      submittingRef.current = false;
      setIsSubmitting(false);
      setEmailFeedback({
        status: 'updated',
        message: 'Profile updated on this device.',
      });
      if (onSuccess) {
        setTimeout(() => onSuccess(saveRes.profile), 450);
      }
      return;
    }

    // 3. Send optional welcome email via EmailJS
    const mailRes = await sendWelcomeEmail({
      name: saveRes.profile.name,
      email: saveRes.profile.email,
      experienceLevel: saveRes.profile.experienceLevel,
    });

    setEmailFeedback(mailRes);
    if (mailRes.status === 'sent' || mailRes.status === 'failed') {
      setCooldown(RESEND_COOLDOWN_SECONDS);
    }

    submittingRef.current = false;
    setIsSubmitting(false);
  };

  const handleResend = async () => {
    if (!savedProfile || isResending || cooldown > 0) return;
    setIsResending(true);
    const mailRes = await sendWelcomeEmail({
      name: savedProfile.name,
      email: savedProfile.email,
      experienceLevel: savedProfile.experienceLevel,
    });
    setEmailFeedback(mailRes);
    setCooldown(RESEND_COOLDOWN_SECONDS);
    setIsResending(false);
  };

  const handleGoToDashboard = () => {
    onSuccess?.(savedProfile);
    navigate('/');
  };

  // Clean confirmation view after profile creation
  if (savedProfile && mode === 'create' && emailFeedback) {
    const firstName = savedProfile.name.trim().split(/\s+/)[0] || savedProfile.name;
    const isSent = emailFeedback.status === 'sent';
    const isFailed = emailFeedback.status === 'failed';

    const statusLine = isSent
      ? `Welcome email sent to ${savedProfile.email}`
      : isFailed
      ? 'Profile saved. Welcome email could not be sent.'
      : 'Profile saved. Email is not configured on this device.';

    return (
      <div className="py-2 text-center space-y-6 animate-fade-up">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#d4ff24]/12 border border-[#d4ff24]/30 flex items-center justify-center text-[#d4ff24]">
          <CheckCircle2 className="w-6 h-6" strokeWidth={1.75} />
        </div>

        <div className="space-y-2">
          <h3 className="font-serif text-3xl text-[#F2F5FB] tracking-tight">
            You&apos;re in, <span className="italic text-[#d4ff24]">{firstName}</span>.
          </h3>
          <p
            className={`text-sm leading-relaxed ${
              isFailed ? 'text-[#FF5C70]' : 'text-[#A3ADC2]'
            }`}
          >
            {statusLine}
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={handleGoToDashboard}
            className="w-full h-12 px-4 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-sm tracking-wide shadow-[0_2px_14px_rgba(212,255,36,0.22)] hover:shadow-[0_4px_16px_rgba(212,255,36,0.32)] flex items-center justify-center gap-2 transition-all"
          >
            <span>Go to dashboard</span>
            <ArrowRight className="w-4 h-4" strokeWidth={2} />
          </button>

          {isFailed && (
            <button
              type="button"
              onClick={handleResend}
              disabled={isResending || cooldown > 0}
              className="w-full h-11 px-4 rounded-xl glass-2 hover:border-[#3C7BEA]/50 text-[#F2F5FB] text-xs font-medium flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
              <span>
                {isResending
                  ? 'Sending...'
                  : cooldown > 0
                  ? `Resend email (${cooldown}s)`
                  : 'Resend email'}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {errors.form && (
        <p className="text-xs text-[#FF5C70]" role="alert">
          {errors.form}
        </p>
      )}

      {emailFeedback?.status === 'updated' && (
        <p className="text-xs text-[#d4ff24]" role="status">
          {emailFeedback.message}
        </p>
      )}

      {/* Full name */}
      <div className="space-y-2">
        <label htmlFor="investra-profile-name" className="text-xs font-medium text-[#A3ADC2] block">
          Full name
        </label>
        <div className="relative">
          <User
            className="w-4 h-4 text-[#6B7690] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.5}
          />
          <input
            id="investra-profile-name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder="Your name"
            maxLength={60}
            required
            className={`w-full h-12 pl-10 pr-10 rounded-xl bg-white/[0.035] border text-[#F2F5FB] text-sm placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all ${
              errors.name ? 'border-[#FF5C70]/60' : 'border-white/[0.08]'
            }`}
          />
        </div>
        {errors.name && (
          <p className="text-xs text-[#FF5C70]" role="alert">
            {errors.name}
          </p>
        )}
      </div>

      {/* Email */}
      <div className="space-y-2">
        <label htmlFor="investra-profile-email" className="text-xs font-medium text-[#A3ADC2] block">
          Email
        </label>
        <div className="relative">
          <Mail
            className="w-4 h-4 text-[#6B7690] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.5}
          />
          <input
            id="investra-profile-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder="you@example.com"
            required
            className={`w-full h-12 pl-10 pr-10 rounded-xl bg-white/[0.035] border text-[#F2F5FB] text-sm placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all ${
              errors.email ? 'border-[#FF5C70]/60' : 'border-white/[0.08]'
            }`}
          />
        </div>
        {errors.email && (
          <p className="text-xs text-[#FF5C70]" role="alert">
            {errors.email}
          </p>
        )}
      </div>

      {/* Experience level */}
      <div className="space-y-2">
        <label className="text-xs font-medium text-[#A3ADC2] block">
          Experience level
        </label>
        <ExperienceDropdown
          value={experienceLevel}
          onChange={(val) => {
            setExperienceLevel(val);
            if (errors.experienceLevel) {
              setErrors((prev) => ({ ...prev, experienceLevel: undefined }));
            }
          }}
          error={errors.experienceLevel}
          disabled={isSubmitting}
        />
        {errors.experienceLevel && (
          <p className="text-xs text-[#FF5C70]" role="alert">
            {errors.experienceLevel}
          </p>
        )}
      </div>

      {/* Consent Checkbox */}
      <div className="space-y-1.5 pt-0.5">
        <label className="flex items-start gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={acceptedDisclaimer}
            onChange={(e) => {
              setAcceptedDisclaimer(e.target.checked);
              if (errors.acceptedDisclaimer) {
                setErrors((prev) => ({ ...prev, acceptedDisclaimer: undefined }));
              }
            }}
            className="mt-0.5 w-4 h-4 rounded bg-[#080B12] border-white/25 text-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA] focus:ring-offset-0 shrink-0"
          />
          <span className="text-xs text-[#A3ADC2] leading-relaxed">
            I understand INVESTRA is an educational platform with virtual money, not financial advice.
          </span>
        </label>
        {errors.acceptedDisclaimer && (
          <p className="text-xs text-[#FF5C70]" role="alert">
            {errors.acceptedDisclaimer}
          </p>
        )}
      </div>

      {/* Submit Action */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center gap-2.5">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="h-12 px-4 rounded-xl text-xs text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
            >
              Cancel
            </button>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-12 px-4 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-sm tracking-wide shadow-[0_2px_14px_rgba(212,255,36,0.22)] hover:shadow-[0_4px_16px_rgba(212,255,36,0.32)] flex items-center justify-center gap-2 transition-all disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
                <span>{mode === 'edit' ? 'Saving changes...' : 'Setting up your profile...'}</span>
              </>
            ) : (
              <>
                <span>{mode === 'edit' ? 'Save changes' : 'Get started'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2} />
              </>
            )}
          </button>
        </div>

        {/* Single Quiet Footnote */}
        <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#6B7690] text-center leading-snug">
          <Lock className="w-3 h-3 shrink-0" strokeWidth={1.5} />
          <span>Your details stay on this device. We&apos;ll email you a welcome message.</span>
        </p>
      </div>
    </form>
  );
}

export default DemoProfileForm;
