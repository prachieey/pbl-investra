import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  Zap,
  ArrowRight,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { getUserInitials } from '../../lib/authStore.js';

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

  const handleClose = useCallback(() => {
    setError(null);
    setSuccessMsg(null);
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

  // Lock body scroll when modal is active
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

  // Escape key listener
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

  const handleSubmit = (e) => {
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
        setSuccessMsg(`Account created! Welcome, ${res.user.name}.`);
        setTimeout(() => {
          setIsSubmitting(false);
          closeAuthModal();
        }, 500);
      }
    }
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
      className="fixed inset-0 z-50 overflow-y-auto p-4 sm:p-6 flex items-center justify-center bg-black/85 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="relative w-full max-w-md max-h-[calc(100vh-2rem)] my-auto bg-gradient-to-b from-[#0C1A15] via-[#091511] to-[#07100D] border border-emerald-500/30 rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.9),0_0_40px_rgba(16,185,129,0.12)] flex flex-col overflow-hidden animate-fade-up">
        {/* Top emerald accent glow line */}
        <div className="h-1 bg-gradient-to-r from-emerald-500 via-teal-400 to-[#00F2FE]" />

        {/* Modal Header (Fixed at top of modal) */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-emerald-500/20 bg-[#07100D]/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.25)]">
              <Zap className="w-4 h-4 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 id="auth-modal-title" className="text-base font-extrabold font-heading text-white tracking-wide">
                  INVESTRA
                </h3>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  AI
                </span>
              </div>
              <p className="text-[10px] text-emerald-400/80 font-mono tracking-wider uppercase">
                Institutional Access Terminal
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close authentication modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Fintech Tabs (Fixed below header) */}
        <div className="px-6 pt-4 pb-2 shrink-0">
          <div className="flex items-center p-1 rounded-xl bg-[#07100D] border border-emerald-500/20 shadow-inner">
            <button
              type="button"
              onClick={() => handleTabSwitch('signin')}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                authModalTab === 'signin'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-[0_2px_12px_rgba(16,185,129,0.35)] scale-[1.01]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch('signup')}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                authModalTab === 'signup'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-[0_2px_12px_rgba(16,185,129,0.35)] scale-[1.01]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain">
          {/* Quick 1-Click Demo Accounts */}
          <div className="p-3.5 rounded-xl bg-[#07100D]/80 border border-emerald-500/20 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                Fast 1-Click Demo Access
              </span>
              <span className="text-[10px] text-emerald-400/80 font-mono">No password required</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {demoUsers.slice(0, 2).map((demo) => (
                <button
                  key={demo.id}
                  type="button"
                  onClick={() => handleQuickDemo(demo.email)}
                  disabled={isSubmitting}
                  className="p-2.5 rounded-xl bg-[#0C1A15] hover:bg-[#112420] border border-emerald-500/20 hover:border-emerald-400/50 text-left transition-all group flex items-center gap-2.5 shadow-sm hover:shadow-[0_0_15px_rgba(16,185,129,0.15)]"
                >
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center font-bold font-mono text-[11px] text-emerald-300 shrink-0 group-hover:scale-105 transition-transform">
                    {getUserInitials(demo.name)}
                  </div>
                  <div className="truncate flex-1 min-w-0">
                    <span className="text-xs font-bold text-slate-100 group-hover:text-emerald-400 block truncate transition-colors">
                      {demo.name}
                    </span>
                    <span className="text-[10px] text-slate-400 truncate block">
                      {demo.role.split(' ')[0]} Persona
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-emerald-500/20" />
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              {authModalTab === 'signin' ? 'Or Sign In with Email' : 'Or Register New Account'}
            </span>
            <div className="flex-1 h-px bg-emerald-500/20" />
          </div>

          {/* Feedback Banners */}
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {authModalTab === 'signup' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-200">
                  Full Name <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Maya Iyer"
                    required
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#07100D] border border-emerald-500/25 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20 transition-all"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-200">
                Email Address <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#07100D] border border-emerald-500/25 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-200">
                  Password <span className="text-rose-400">*</span>
                </label>
                {authModalTab === 'signin' && (
                  <span className="text-[10px] text-emerald-400/80 font-mono">
                    Demo: password123
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-[#07100D] border border-emerald-500/25 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {authModalTab === 'signup' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-200">
                  Trading Specialty Persona
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#07100D] border border-emerald-500/25 text-slate-200 text-xs focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20"
                >
                  <option value="Lead Quantitative Strategist">Lead Quantitative Strategist</option>
                  <option value="Active Equity Trader">Active Equity Trader</option>
                  <option value="Fundamental Analyst">Fundamental Analyst</option>
                  <option value="Academic Researcher">Academic Researcher</option>
                </select>
              </div>
            )}

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 hover:from-emerald-300 hover:to-teal-300 text-slate-950 font-extrabold text-xs tracking-wide shadow-[0_4px_20px_rgba(16,185,129,0.35)] hover:shadow-[0_6px_28px_rgba(16,185,129,0.5)] flex items-center justify-center gap-2 transition-all scale-[1.01] active:scale-[0.99] disabled:opacity-50"
              >
                <span>{authModalTab === 'signin' ? 'Sign In to Terminal' : 'Create Investra Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Privacy & Safety Note */}
          <div className="pt-3 border-t border-emerald-500/15 flex items-center justify-center gap-1.5 text-[10px] text-slate-400 text-center">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Simulated client authentication • Encrypted local session</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuthModal;
