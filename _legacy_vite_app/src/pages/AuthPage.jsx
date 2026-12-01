/**
 * Login & Signup Page (`src/pages/AuthPage.jsx`) — Routes: `/login`, `/signup`, `/register`
 *
 * Purpose:
 *   Unified authentication screen supporting:
 *   - Account registration (`signup()` -> `POST /api/auth/signup`) with client + server validation
 *   - Account sign-in (`login()` -> `POST /api/auth/login`) with HTTP-only JWT session cookie
 *   - One-click Demo Mode (`enterDemoMode()`) for instant sandbox exploration without creating an account
 *   - Email verification banner & resend link after registration
 */

import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  FlaskConical,
  ShieldCheck,
  ChevronLeft,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import Logo from '../components/ui/Logo.jsx';
import { ExperienceDropdown } from '../components/profile/ExperienceDropdown.jsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, signup, resendVerificationEmail, enterDemoMode, isDemo } = useAuth();

  const isSignupRoute =
    location.pathname.startsWith('/signup') || location.pathname.startsWith('/register');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('Beginner');
  const [acceptedDisclaimer, setAcceptedDisclaimer] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEnteringDemo, setIsEnteringDemo] = useState(false);

  // Post-registration confirmation & verification state
  const [registrationResult, setRegistrationResult] = useState(null);
  const [resendState, setResendState] = useState({
    loading: false,
    feedback: '',
    isError: false,
    cooldown: 0,
  });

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

  const redirectDestination =
    typeof location.state?.from === 'string' &&
    location.state.from.startsWith('/') &&
    !location.state.from.startsWith('/login') &&
    !location.state.from.startsWith('/signup') &&
    !location.state.from.startsWith('/register')
      ? location.state.from
      : '/';

  const clearErrors = () => {
    setFormError('');
    setFieldErrors({});
  };

  const validateSignupFields = () => {
    const errs = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      errs.name = 'Full name is required.';
    } else if (trimmedName.length < 2) {
      errs.name = 'Full name must be at least 2 characters.';
    } else if (trimmedName.length > 60) {
      errs.name = 'Full name must be 60 characters or fewer.';
    }

    if (!trimmedEmail) {
      errs.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errs.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errs.password = 'Password is required.';
    } else if (password.length < 8) {
      errs.password = 'Password must be at least 8 characters.';
    } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errs.password = 'Password must include at least one letter and one number.';
    }

    if (confirmPassword !== password) {
      errs.confirmPassword = 'Passwords do not match.';
    }

    if (!experienceLevel) {
      errs.experienceLevel = 'Please select your experience level.';
    }

    if (!acceptedDisclaimer) {
      errs.acceptedDisclaimer =
        'Please confirm you understand INVESTRA uses virtual money and is not financial advice.';
    }

    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || isEnteringDemo) return;

    clearErrors();

    if (isSignupRoute) {
      const errs = validateSignupFields();
      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        return;
      }

      setIsSubmitting(true);
      const res = await signup({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        experienceLevel,
      });
      setIsSubmitting(false);

      if (!res.ok) {
        if (res.errors) setFieldErrors(res.errors);
        setFormError(res.error || 'Could not create your account.');
        return;
      }

      setRegistrationResult({
        user: res.user,
        message:
          res.message ||
          'Thank you for registering with Investra! Your account has been created successfully. Welcome to Investra.',
        emailDelivery: res.emailDelivery,
      });
      setResendState({
        loading: false,
        feedback: '',
        isError: false,
        cooldown: 30,
      });
      return;
    }

    // Login flow
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setFormError('Please enter both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    const res = await login({
      email: trimmedEmail,
      password,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setFormError(res.error || 'Invalid email or password.');
      return;
    }

    navigate(redirectDestination, { replace: true });
  };

  const handleResendAfterSignup = async () => {
    if (!registrationResult?.user?.email || resendState.loading || resendState.cooldown > 0) {
      return;
    }

    setResendState((prev) => ({ ...prev, loading: true, feedback: '', isError: false }));
    const res = await resendVerificationEmail(registrationResult.user.email);
    if (!res.ok) {
      setResendState({
        loading: false,
        feedback: res.error || 'Failed to resend verification email.',
        isError: true,
        cooldown: res.retryAfterSeconds || 0,
      });
      return;
    }

    if (res.emailDelivery) {
      setRegistrationResult((prev) =>
        prev ? { ...prev, emailDelivery: res.emailDelivery } : prev
      );
    }

    setResendState({
      loading: false,
      feedback: res.message || 'Verification email processed.',
      isError: false,
      cooldown: 30,
    });
  };

  const handleEnterDemo = async () => {
    if (isSubmitting || isEnteringDemo) return;
    clearErrors();
    setIsEnteringDemo(true);
    await enterDemoMode();
    setIsEnteringDemo(false);
    navigate(redirectDestination, { replace: true });
  };

  // Extract internal path if devVerificationUrl points to local origin
  const getLocalVerifyPath = (fullUrl) => {
    if (!fullUrl) return null;
    try {
      const parsed = new URL(fullUrl);
      return `${parsed.pathname}${parsed.search}`;
    } catch {
      return null;
    }
  };

  return (
    <div className="min-h-screen bg-investra-ambient text-[#F2F5FB] flex flex-col justify-between px-4 py-8 sm:px-6 selection:bg-[#1558c9]/35 selection:text-white">
      {/* Top Bar */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4 relative z-10">
        <Link to="/" className="inline-flex items-center gap-2">
          <Logo size="md" showWordmark={true} />
        </Link>

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-1 border border-white/[0.08] hover:border-[#3C7BEA]/40 text-xs text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>{isDemo ? 'Back to Demo Mode' : 'Market Dashboard'}</span>
        </Link>
      </header>

      {/* Main Centered Auth Card */}
      <main className="w-full max-w-[480px] mx-auto my-8 space-y-5 relative z-10 animate-fade-up">
        {registrationResult ? (
          /* POST-REGISTRATION CONFIRMATION & EMAIL VERIFICATION CARD */
          <div className="glass-3 p-6 sm:p-8 rounded-2xl border border-[#3C7BEA]/35 space-y-6">
            <div className="-mt-6 sm:-mt-8 -mx-6 sm:-mx-8 mb-2 h-[1px] bg-gradient-to-r from-transparent via-[#d4ff24]/70 to-transparent" />

            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#d4ff24]/15 border border-[#d4ff24]/35 flex items-center justify-center text-[#d4ff24] shrink-0">
                <CheckCircle2 className="w-6 h-6" strokeWidth={1.75} />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#d4ff24]">
                  Registration Complete
                </span>
                <h1 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB] leading-tight">
                  Welcome to Investra, {registrationResult.user.name.split(/\s+/)[0]}!
                </h1>
              </div>
            </div>

            <p className="text-sm text-[#F2F5FB] leading-relaxed bg-white/[0.03] border border-white/[0.08] p-4 rounded-xl">
              {registrationResult.message}
            </p>

            {/* Honest Email Delivery / Verification Status */}
            {registrationResult.emailDelivery?.sent ? (
              <div className="p-4 rounded-xl bg-[#1558c9]/15 border border-[#3C7BEA]/35 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#6C9CF5]">
                  <Mail className="w-4 h-4" strokeWidth={1.75} />
                  <span>Confirmation &amp; verification email sent</span>
                </div>
                <p className="text-xs text-[#A3ADC2] leading-relaxed">
                  We sent a verification link to{' '}
                  <strong className="text-[#F2F5FB] font-mono">
                    {registrationResult.user.email}
                  </strong>
                  . Click the link in your inbox within 24 hours to mark your email as verified.
                </p>
              </div>
            ) : registrationResult.emailDelivery?.mode === 'development_unconfigured' ? (
              <div className="p-4 rounded-xl bg-[#F5B84B]/12 border border-[#F5B84B]/35 space-y-3">
                <div className="flex items-start gap-2 text-xs text-[#F5B84B]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <div className="space-y-1">
                    <span className="font-semibold block">
                      Development Mode — Email Provider Not Configured
                    </span>
                    <p className="text-[#A3ADC2] leading-relaxed">
                      {registrationResult.emailDelivery.message} Configure{' '}
                      <code className="font-mono text-[#F2F5FB]">SMTP_HOST</code>,{' '}
                      <code className="font-mono text-[#F2F5FB]">SMTP_USER</code>, and{' '}
                      <code className="font-mono text-[#F2F5FB]">SMTP_PASS</code> (or{' '}
                      <code className="font-mono text-[#F2F5FB]">RESEND_API_KEY</code>) in{' '}
                      <code className="font-mono text-[#F2F5FB]">backend/.env</code> to send real
                      emails.
                    </p>
                  </div>
                </div>

                {registrationResult.emailDelivery.devVerificationUrl && (
                  <Link
                    to={
                      getLocalVerifyPath(registrationResult.emailDelivery.devVerificationUrl) ||
                      '/verify-email'
                    }
                    className="w-full py-2.5 px-3.5 rounded-xl bg-[#F5B84B]/20 hover:bg-[#F5B84B]/30 border border-[#F5B84B]/45 text-[#F5B84B] hover:text-[#F2F5FB] text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Open Verification Link (Dev Preview)</span>
                  </Link>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#FF5C70]/12 border border-[#FF5C70]/35 text-xs text-[#FF5C70] leading-relaxed">
                {registrationResult.emailDelivery?.message ||
                  'Verification email could not be sent right now. Use Resend Verification Email below.'}
              </div>
            )}

            {resendState.feedback && (
              <p
                className={`text-xs ${
                  resendState.isError ? 'text-[#FF5C70]' : 'text-[#d4ff24]'
                }`}
                role="status"
              >
                {resendState.feedback}
              </p>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => navigate(redirectDestination, { replace: true })}
                className="w-full h-11 px-4 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-sm flex items-center justify-center gap-2 shadow-[0_2px_14px_rgba(212,255,36,0.22)] transition-all"
              >
                <span>
                  {redirectDestination !== '/'
                    ? 'Continue to Requested Feature'
                    : 'Continue to Terminal'}
                </span>
                <ArrowRight className="w-4 h-4" strokeWidth={2} />
              </button>

              <button
                type="button"
                onClick={handleResendAfterSignup}
                disabled={resendState.loading || resendState.cooldown > 0}
                className="w-full h-10 px-4 rounded-xl glass-2 hover:border-[#3C7BEA]/50 text-[#F2F5FB] text-xs font-medium flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${resendState.loading ? 'animate-spin' : ''}`}
                  strokeWidth={1.5}
                />
                <span>
                  {resendState.loading
                    ? 'Sending verification email...'
                    : resendState.cooldown > 0
                    ? `Resend verification email (${resendState.cooldown}s)`
                    : 'Resend verification email'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="glass-3 p-6 sm:p-8 rounded-2xl border border-[#3C7BEA]/35 space-y-6">
              {/* Cobalt top hairline */}
              <div className="-mt-6 sm:-mt-8 -mx-6 sm:-mx-8 mb-2 h-[1px] bg-gradient-to-r from-transparent via-[#3C7BEA]/70 to-transparent" />

              {/* Destination banner when redirected from a protected feature */}
              {redirectDestination !== '/' && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#1558c9]/15 border border-[#3C7BEA]/35 text-xs text-[#A3ADC2] flex items-center justify-between gap-2">
                  <span>
                    Sign in or register to continue to{' '}
                    <strong className="font-mono text-[#F2F5FB]">{redirectDestination}</strong>
                  </span>
                </div>
              )}

              {/* Mode Tabs */}
              <div className="grid grid-cols-2 p-1 rounded-xl bg-[#080B12]/90 border border-white/[0.08]">
                <Link
                  to="/login"
                  state={location.state}
                  onClick={clearErrors}
                  className={`py-2 text-center rounded-lg text-xs font-semibold transition-all ${
                    !isSignupRoute
                      ? 'bg-[#1558c9]/25 text-[#F2F5FB] border border-[#3C7BEA]/40 shadow-sm'
                      : 'text-[#A3ADC2] hover:text-[#F2F5FB] border border-transparent'
                  }`}
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  state={location.state}
                  onClick={clearErrors}
                  className={`py-2 text-center rounded-lg text-xs font-semibold transition-all ${
                    isSignupRoute
                      ? 'bg-[#1558c9]/25 text-[#F2F5FB] border border-[#3C7BEA]/40 shadow-sm'
                      : 'text-[#A3ADC2] hover:text-[#F2F5FB] border border-transparent'
                  }`}
                >
                  Create Account
                </Link>
              </div>

              {/* Heading */}
              <div className="space-y-1">
                <h1 className="font-serif text-3xl sm:text-4xl text-[#F2F5FB] tracking-tight leading-tight">
                  {isSignupRoute ? (
                    <>
                      Create your <span className="italic text-[#d4ff24]">account</span>
                    </>
                  ) : (
                    <>
                      Welcome <span className="italic text-[#d4ff24]">back</span>
                    </>
                  )}
                </h1>
                <p className="text-xs sm:text-sm text-[#A3ADC2] leading-relaxed">
                  {isSignupRoute
                    ? 'Register a personal Investra account to manage your virtual portfolio, watchlist, and trade journal.'
                    : 'Sign in with your registered email and password to access your portfolio and saved data.'}
                </p>
              </div>

              {/* Form Error Alert */}
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FF5C70]/12 border border-[#FF5C70]/35 text-xs text-[#FF5C70] leading-relaxed"
                >
                  {formError}
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {isSignupRoute && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="investra-auth-name"
                      className="text-xs font-medium text-[#A3ADC2] block"
                    >
                      Full name
                    </label>
                    <div className="relative">
                      <User
                        className="w-4 h-4 text-[#6B7690] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        strokeWidth={1.5}
                      />
                      <input
                        id="investra-auth-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (fieldErrors.name) {
                            setFieldErrors((prev) => ({ ...prev, name: undefined }));
                          }
                        }}
                        placeholder="Aarav Sharma"
                        maxLength={60}
                        required
                        className={`w-full h-11 pl-10 pr-4 rounded-xl bg-white/[0.035] border text-[#F2F5FB] text-sm placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all ${
                          fieldErrors.name ? 'border-[#FF5C70]/60' : 'border-white/[0.08]'
                        }`}
                      />
                    </div>
                    {fieldErrors.name && (
                      <p className="text-xs text-[#FF5C70]" role="alert">
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>
                )}

                {/* Email */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="investra-auth-email"
                    className="text-xs font-medium text-[#A3ADC2] block"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[#6B7690] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.5}
                    />
                    <input
                      id="investra-auth-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) {
                          setFieldErrors((prev) => ({ ...prev, email: undefined }));
                        }
                      }}
                      placeholder="you@example.com"
                      required
                      className={`w-full h-11 pl-10 pr-4 rounded-xl bg-white/[0.035] border text-[#F2F5FB] text-sm placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all ${
                        fieldErrors.email ? 'border-[#FF5C70]/60' : 'border-white/[0.08]'
                      }`}
                    />
                  </div>
                  {fieldErrors.email && (
                    <p className="text-xs text-[#FF5C70]" role="alert">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="investra-auth-password"
                      className="text-xs font-medium text-[#A3ADC2] block"
                    >
                      Password
                    </label>
                    {isSignupRoute && (
                      <span className="text-[10px] font-mono text-[#6B7690]">
                        Min 8 chars · letter + number
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#6B7690] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.5}
                    />
                    <input
                      id="investra-auth-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isSignupRoute ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) {
                          setFieldErrors((prev) => ({ ...prev, password: undefined }));
                        }
                      }}
                      placeholder={isSignupRoute ? 'Create a strong password' : 'Enter your password'}
                      required
                      className={`w-full h-11 pl-10 pr-10 rounded-xl bg-white/[0.035] border text-[#F2F5FB] text-sm placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all ${
                        fieldErrors.password ? 'border-[#FF5C70]/60' : 'border-white/[0.08]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#6B7690] hover:text-[#F2F5FB] transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" strokeWidth={1.5} />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={1.5} />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-xs text-[#FF5C70]" role="alert">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                {/* Signup-only fields */}
                {isSignupRoute && (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="investra-auth-confirm-password"
                        className="text-xs font-medium text-[#A3ADC2] block"
                      >
                        Confirm password
                      </label>
                      <div className="relative">
                        <Lock
                          className="w-4 h-4 text-[#6B7690] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          strokeWidth={1.5}
                        />
                        <input
                          id="investra-auth-confirm-password"
                          name="confirmPassword"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value);
                            if (fieldErrors.confirmPassword) {
                              setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                            }
                          }}
                          placeholder="Re-enter your password"
                          required
                          className={`w-full h-11 pl-10 pr-4 rounded-xl bg-white/[0.035] border text-[#F2F5FB] text-sm placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all ${
                            fieldErrors.confirmPassword
                              ? 'border-[#FF5C70]/60'
                              : 'border-white/[0.08]'
                          }`}
                        />
                      </div>
                      {fieldErrors.confirmPassword && (
                        <p className="text-xs text-[#FF5C70]" role="alert">
                          {fieldErrors.confirmPassword}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-[#A3ADC2] block">
                        Experience level
                      </label>
                      <ExperienceDropdown
                        value={experienceLevel}
                        onChange={(val) => {
                          setExperienceLevel(val);
                          if (fieldErrors.experienceLevel) {
                            setFieldErrors((prev) => ({ ...prev, experienceLevel: undefined }));
                          }
                        }}
                        error={fieldErrors.experienceLevel}
                        disabled={isSubmitting}
                      />
                      {fieldErrors.experienceLevel && (
                        <p className="text-xs text-[#FF5C70]" role="alert">
                          {fieldErrors.experienceLevel}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5 pt-0.5">
                      <label className="flex items-start gap-2.5 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={acceptedDisclaimer}
                          onChange={(e) => {
                            setAcceptedDisclaimer(e.target.checked);
                            if (fieldErrors.acceptedDisclaimer) {
                              setFieldErrors((prev) => ({
                                ...prev,
                                acceptedDisclaimer: undefined,
                              }));
                            }
                          }}
                          className="mt-0.5 w-4 h-4 rounded bg-[#080B12] border-white/25 text-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA] focus:ring-offset-0 shrink-0"
                        />
                        <span className="text-xs text-[#A3ADC2] leading-relaxed">
                          I understand INVESTRA is an educational platform with virtual paper-trading capital, not financial advice.
                        </span>
                      </label>
                      {fieldErrors.acceptedDisclaimer && (
                        <p className="text-xs text-[#FF5C70]" role="alert">
                          {fieldErrors.acceptedDisclaimer}
                        </p>
                      )}
                    </div>
                  </>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isSubmitting || isEnteringDemo}
                  className="w-full h-11 px-4 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-sm tracking-wide shadow-[0_2px_14px_rgba(212,255,36,0.22)] hover:shadow-[0_4px_16px_rgba(212,255,36,0.32)] flex items-center justify-center gap-2 transition-all disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
                      <span>{isSignupRoute ? 'Creating account...' : 'Signing in...'}</span>
                    </>
                  ) : (
                    <>
                      <span>{isSignupRoute ? 'Create Account' : 'Sign In'}</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={2} />
                    </>
                  )}
                </button>
              </form>

              {/* Switch Link */}
              <p className="text-xs text-center text-[#A3ADC2]">
                {isSignupRoute ? (
                  <>
                    Already have an account?{' '}
                    <Link
                      to="/login"
                      state={location.state}
                      onClick={clearErrors}
                      className="text-[#6C9CF5] hover:text-[#F2F5FB] font-medium transition-colors"
                    >
                      Sign In
                    </Link>
                  </>
                ) : (
                  <>
                    New to INVESTRA?{' '}
                    <Link
                      to="/signup"
                      state={location.state}
                      onClick={clearErrors}
                      className="text-[#6C9CF5] hover:text-[#F2F5FB] font-medium transition-colors"
                    >
                      Create an account
                    </Link>
                  </>
                )}
              </p>
            </div>

            {/* Clearly Separated Demo Mode Entry Card */}
            <div className="glass-2 p-5 rounded-2xl border border-[#F5B84B]/30 space-y-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#F5B84B]/15 border border-[#F5B84B]/35 text-[10px] font-mono font-semibold uppercase tracking-wider text-[#F5B84B]">
                  <FlaskConical className="w-3 h-3" strokeWidth={1.75} />
                  <span>Simulated Demo Mode</span>
                </div>
                <h2 className="text-sm font-semibold text-[#F2F5FB]">
                  Explore simulated features without registering
                </h2>
                <p className="text-xs text-[#A3ADC2] leading-relaxed">
                  Try an isolated Demo Account preloaded with simulated NSE trades and watchlist. Demo activity never touches registered user accounts.
                </p>
              </div>

              <button
                type="button"
                onClick={handleEnterDemo}
                disabled={isSubmitting || isEnteringDemo}
                className="w-full h-10 px-4 rounded-xl bg-[#F5B84B]/15 hover:bg-[#F5B84B]/25 border border-[#F5B84B]/40 text-[#F5B84B] hover:text-[#F2F5FB] text-xs font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-60"
              >
                {isEnteringDemo ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
                    <span>Launching Demo Mode...</span>
                  </>
                ) : (
                  <>
                    <FlaskConical className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Enter Demo Mode</span>
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </main>

      {/* Quiet Security & Compliance Footer */}
      <footer className="max-w-5xl w-full mx-auto text-center relative z-10">
        <p className="inline-flex items-center gap-1.5 text-[11px] text-[#6B7690] font-mono">
          <ShieldCheck className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
          <span>Encrypted credentials · Simulated market terminal · Not financial advice</span>
        </p>
      </footer>
    </div>
  );
}

export default AuthPage;
