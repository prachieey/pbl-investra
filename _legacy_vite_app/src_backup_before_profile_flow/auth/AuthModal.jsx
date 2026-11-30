import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { getUserInitials } from '../../lib/authStore.js';
import { sendWelcomeEmail } from '../../lib/welcomeEmail.js';
import { Logo } from '../ui/Logo.jsx';
import { DataTag } from '../ui/DataTag.jsx';
import { WelcomeEmailCard } from './WelcomeEmailCard.jsx';

export function AuthModal() {
  const {
    isAuthModalOpen,
    closeAuthModal,
    authModalTab,
    setAuthModalTab,
    login,
    signup,
    quickLogin,
    demoUsers,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Active Equity Trader');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [welcomeEmail, setWelcomeEmail] = useState(null);
  const [isResending, setIsResending] = useState(false);

  const handleClose = useCallback(() => {
    setError(null);
    setSuccessMsg(null);
    setWelcomeEmail(null);
    setEmail('');
    setPassword('');
    setName('');
    setShowPassword(false);
    closeAuthModal();
  }, [closeAuthModal]);

  const handleTabSwitch = useCallback((newTab) => {
    setAuthModalTab(newTab);
    setError(null);
    setSuccessMsg(null);
  }, [setAuthModalTab]);

  useEffect(() => {
    if (isAuthModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isAuthModalOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isAuthModalOpen) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAuthModalOpen, handleClose]);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setIsSubmitting(true);

    if (authModalTab === 'signin') {
      const res = login({ email, password });
      if (!res.ok) {
        setError(res.error);
        setIsSubmitting(false);
      } else {
        setSuccessMsg(`Welcome back, ${res.user.name}!`);
        setTimeout(() => {
          setIsSubmitting(false);
          closeAuthModal();
        }, 500);
      }
    } else {
      const res = signup({ name, email, password, role });
      if (!res.ok) {
        setError(res.error);
        setIsSubmitting(false);
      } else {
        const mailRes = await sendWelcomeEmail({
          name: res.user.name,
          email: res.user.email,
          role: res.user.role,
        });
        setWelcomeEmail(mailRes.record);
        setIsSubmitting(false);
      }
    }
  };

  const handleResendWelcome = async () => {
    if (!welcomeEmail) return;
    setIsResending(true);
    const mailRes = await sendWelcomeEmail({
      name: welcomeEmail.recipientName,
      email: welcomeEmail.to,
      role: welcomeEmail.role,
      confirmationCode: welcomeEmail.confirmationCode,
    });
    setWelcomeEmail(mailRes.record);
    setIsResending(false);
  };

  const handleQuickDemo = (demoEmail) => {
    setError(null);
    setIsSubmitting(true);
    const res = quickLogin(demoEmail);
    if (res.ok) {
      setSuccessMsg(`Signed in as ${res.user.name}!`);
      setTimeout(() => {
        setIsSubmitting(false);
        closeAuthModal();
      }, 400);
    } else {
      setError(res.error);
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 overflow-y-auto p-4 sm:p-6 flex items-center justify-center bg-[#030407]/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="relative w-full max-w-md max-h-[min(90vh,640px)] my-auto glass-3 rounded-2xl flex flex-col overflow-hidden animate-fade-up">
        {/* Subtle cobalt hairline top highlight */}
        <div className="h-[1px] bg-gradient-to-r from-transparent via-[#3C7BEA]/60 to-transparent" />

        {/* Modal Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-white/[0.08] bg-[#080B12]/70 shrink-0">
          <div className="flex items-center gap-3">
            <Logo size="sm" showWordmark={true} />
            <div className="hidden sm:block h-3.5 w-px bg-white/[0.1]" />
            <span
              id="auth-modal-title"
              className="hidden sm:inline text-[11px] font-mono text-[#A3ADC2] tracking-wider uppercase"
            >
              Terminal Access
            </span>
          </div>

          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-[#A3ADC2] hover:text-[#F2F5FB] hover:bg-white/[0.06] transition-colors"
            aria-label="Close authentication modal"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Segmented Control (hidden when showing Welcome Email confirmation) */}
        {!welcomeEmail && (
          <div className="px-6 pt-4 pb-1 shrink-0">
            <div className="flex items-center p-1 rounded-xl bg-white/[0.035] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => handleTabSwitch('signin')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  authModalTab === 'signin'
                    ? 'bg-[#1558c9]/22 text-[#F2F5FB] border border-[#3C7BEA]/35 shadow-sm'
                    : 'text-[#A3ADC2] hover:text-[#F2F5FB] border border-transparent'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch('signup')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  authModalTab === 'signup'
                    ? 'bg-[#1558c9]/22 text-[#F2F5FB] border border-[#3C7BEA]/35 shadow-sm'
                    : 'text-[#A3ADC2] hover:text-[#F2F5FB] border border-transparent'
                }`}
              >
                Create Account
              </button>
            </div>
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0 overscroll-contain">
          {welcomeEmail ? (
            <WelcomeEmailCard
              emailRecord={welcomeEmail}
              onConfirm={handleClose}
              onResend={handleResendWelcome}
              isResending={isResending}
            />
          ) : (
            <>
          {/* Quick 1-Click Demo Accounts */}
          <div className="p-3.5 rounded-xl glass-1 border border-white/[0.08] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#F2F5FB] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#F5B84B]" strokeWidth={1.5} />
                Instant Demo Access
              </span>
              <span className="text-[10px] text-[#A3ADC2] font-mono">No password required</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {demoUsers.slice(0, 2).map((demo) => (
                <button
                  key={demo.id}
                  type="button"
                  onClick={() => handleQuickDemo(demo.email)}
                  disabled={isSubmitting}
                  className="p-2.5 rounded-xl glass-2 hover:border-[#3C7BEA]/50 text-left transition-all group flex items-center gap-2.5"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#1558c9]/20 border border-[#3C7BEA]/35 flex items-center justify-center font-mono text-[11px] font-semibold text-[#6C9CF5] shrink-0">
                    {getUserInitials(demo.name)}
                  </div>
                  <div className="truncate flex-1 min-w-0">
                    <span className="text-xs font-medium text-[#F2F5FB] group-hover:text-[#6C9CF5] block truncate transition-colors">
                      {demo.name}
                    </span>
                    <span className="text-[10px] text-[#A3ADC2] truncate block">
                      {demo.role.split(' ')[0]} Persona
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-white/[0.08]" />
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7690]">
              {authModalTab === 'signin' ? 'Or Sign In with Email' : 'Or Register New Account'}
            </span>
            <div className="flex-1 h-px bg-white/[0.08]" />
          </div>

          {/* Feedback Banners */}
          {error && (
            <div className="p-3 rounded-xl bg-[#FF5C70]/12 border border-[#FF5C70]/25 text-[#FF5C70] text-xs flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF5C70] shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-[#d4ff24]/12 border border-[#d4ff24]/25 text-[#d4ff24] text-xs flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#d4ff24] shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {authModalTab === 'signup' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#A3ADC2]">
                  Full Name <span className="text-[#FF5C70]">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#6B7690] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Maya Iyer"
                    required
                    className="w-full pl-9 pr-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#A3ADC2]">
                Email Address <span className="text-[#FF5C70]">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#6B7690] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  required
                  className="w-full pl-9 pr-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#A3ADC2]">
                  Password <span className="text-[#FF5C70]">*</span>
                </label>
                {authModalTab === 'signin' && (
                  <span className="text-[10px] text-[#A3ADC2] font-mono">
                    Demo: password123
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B7690] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-9 pr-10 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                </button>
              </div>
            </div>

            {authModalTab === 'signup' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#A3ADC2]">
                  Trading Specialty Persona
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#F2F5FB] text-xs focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25"
                >
                  <option value="Lead Quantitative Strategist" className="bg-[#080B12] text-[#F2F5FB]">Lead Quantitative Strategist</option>
                  <option value="Active Equity Trader" className="bg-[#080B12] text-[#F2F5FB]">Active Equity Trader</option>
                  <option value="Fundamental Analyst" className="bg-[#080B12] text-[#F2F5FB]">Fundamental Analyst</option>
                  <option value="Academic Researcher" className="bg-[#080B12] text-[#F2F5FB]">Academic Researcher</option>
                </select>
              </div>
            )}

            {/* Submit Button: Solid Acid Lime with Midnight Black text */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-xs tracking-wide shadow-[0_2px_14px_rgba(212,255,36,0.22)] hover:shadow-[0_4px_16px_rgba(212,255,36,0.32)] flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                <span>{authModalTab === 'signin' ? 'Sign In to Terminal' : 'Create Investra Account'}</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
          </form>

          {/* Privacy & Provenance Disclosure */}
          <div className="pt-2 flex justify-center">
            <DataTag type="simulated" label="Simulated client authentication · Encrypted local persistence" />
          </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default AuthModal;
