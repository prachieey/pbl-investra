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
import { Logo } from '../ui/Logo.jsx';
import { DataTag } from '../ui/DataTag.jsx';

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
      className="fixed inset-0 z-50 overflow-y-auto p-4 sm:p-6 flex items-center justify-center bg-black/80 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="relative w-full max-w-md max-h-[min(90vh,640px)] my-auto glass-3 rounded-2xl border border-white/[0.08] shadow-[0_24px_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden animate-fade-up">
        {/* Subtle hairline top highlight */}
        <div className="h-[1px] bg-gradient-to-r from-transparent via-[#2BD48D]/40 to-transparent" />

        {/* Modal Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-white/[0.06] bg-[#0A100D]/60 shrink-0">
          <div className="flex items-center gap-3">
            <Logo size="sm" showWordmark={true} />
            <div className="hidden sm:block h-3.5 w-px bg-white/[0.1]" />
            <span className="hidden sm:inline text-[11px] font-mono text-[#9AA59E] tracking-wider uppercase">
              Terminal Access
            </span>
          </div>

          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-[#9AA59E] hover:text-[#EDEFE9] hover:bg-white/[0.05] transition-colors"
            aria-label="Close authentication modal"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Segmented Control */}
        <div className="px-6 pt-4 pb-1 shrink-0">
          <div className="flex items-center p-1 rounded-xl bg-white/[0.03] border border-white/[0.06]">
            <button
              type="button"
              onClick={() => handleTabSwitch('signin')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                authModalTab === 'signin'
                  ? 'bg-white/[0.08] text-[#EDEFE9] shadow-sm'
                  : 'text-[#9AA59E] hover:text-[#EDEFE9]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch('signup')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${
                authModalTab === 'signup'
                  ? 'bg-white/[0.08] text-[#EDEFE9] shadow-sm'
                  : 'text-[#9AA59E] hover:text-[#EDEFE9]'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0 overscroll-contain">
          {/* Quick 1-Click Demo Accounts */}
          <div className="p-3.5 rounded-xl glass-1 border border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#EDEFE9] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D6B98A]" strokeWidth={1.5} />
                Instant Demo Access
              </span>
              <span className="text-[10px] text-[#9AA59E] font-mono">No password required</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {demoUsers.slice(0, 2).map((demo) => (
                <button
                  key={demo.id}
                  type="button"
                  onClick={() => handleQuickDemo(demo.email)}
                  disabled={isSubmitting}
                  className="p-2.5 rounded-xl glass-2 hover:border-[#2BD48D]/30 text-left transition-all group flex items-center gap-2.5"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#2BD48D]/10 border border-[#2BD48D]/25 flex items-center justify-center font-mono text-[11px] font-semibold text-[#2BD48D] shrink-0">
                    {getUserInitials(demo.name)}
                  </div>
                  <div className="truncate flex-1 min-w-0">
                    <span className="text-xs font-medium text-[#EDEFE9] group-hover:text-[#2BD48D] block truncate transition-colors">
                      {demo.name}
                    </span>
                    <span className="text-[10px] text-[#9AA59E] truncate block">
                      {demo.role.split(' ')[0]} Persona
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-white/[0.06]" />
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#66726B]">
              {authModalTab === 'signin' ? 'Or Sign In with Email' : 'Or Register New Account'}
            </span>
            <div className="flex-1 h-px bg-white/[0.06]" />
          </div>

          {/* Feedback Banners */}
          {error && (
            <div className="p-3 rounded-xl bg-[#F0716B]/10 border border-[#F0716B]/20 text-[#F0716B] text-xs flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F0716B] shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-[#2BD48D]/10 border border-[#2BD48D]/20 text-[#2BD48D] text-xs flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2BD48D] shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {authModalTab === 'signup' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#9AA59E]">
                  Full Name <span className="text-[#F0716B]">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#66726B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Maya Iyer"
                    required
                    className="w-full pl-9 pr-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs placeholder-[#66726B] focus:outline-none focus:border-[#2BD48D]/50 focus:ring-1 focus:ring-[#2BD48D]/20 transition-all"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#9AA59E]">
                Email Address <span className="text-[#F0716B]">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#66726B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  required
                  className="w-full pl-9 pr-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs placeholder-[#66726B] focus:outline-none focus:border-[#2BD48D]/50 focus:ring-1 focus:ring-[#2BD48D]/20 transition-all font-mono"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#9AA59E]">
                  Password <span className="text-[#F0716B]">*</span>
                </label>
                {authModalTab === 'signin' && (
                  <span className="text-[10px] text-[#9AA59E] font-mono">
                    Demo: password123
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#66726B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-9 pr-10 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs placeholder-[#66726B] focus:outline-none focus:border-[#2BD48D]/50 focus:ring-1 focus:ring-[#2BD48D]/20 transition-all font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9AA59E] hover:text-[#EDEFE9] transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
                </button>
              </div>
            </div>

            {authModalTab === 'signup' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#9AA59E]">
                  Trading Specialty Persona
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl glass-1 border border-white/[0.08] text-[#EDEFE9] text-xs focus:outline-none focus:border-[#2BD48D]/50 focus:ring-1 focus:ring-[#2BD48D]/20"
                >
                  <option value="Lead Quantitative Strategist" className="bg-[#09120D] text-[#EDEFE9]">Lead Quantitative Strategist</option>
                  <option value="Active Equity Trader" className="bg-[#09120D] text-[#EDEFE9]">Active Equity Trader</option>
                  <option value="Fundamental Analyst" className="bg-[#09120D] text-[#EDEFE9]">Fundamental Analyst</option>
                  <option value="Academic Researcher" className="bg-[#09120D] text-[#EDEFE9]">Academic Researcher</option>
                </select>
              </div>
            )}

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl bg-[#2BD48D] hover:bg-[#34E098] text-[#060A08] font-semibold text-xs tracking-wide shadow-[0_2px_12px_rgba(43,212,141,0.25)] flex items-center justify-center gap-2 transition-all disabled:opacity-50"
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
        </div>
      </div>
    </div>
  );
}

export default AuthModal;
