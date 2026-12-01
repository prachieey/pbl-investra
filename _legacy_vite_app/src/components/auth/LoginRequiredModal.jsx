import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, LogIn, UserPlus, FlaskConical, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';

/**
 * Reusable Login Required Prompt Card & Modal
 * Shown whenever a logged-out user clicks a protected action (Watchlist, Buy/Sell,
 * Save Profile/Call, Trade Journal) or visits a protected route (/trading, /watchlist, /profile).
 */
export function LoginRequiredCard({
  featureName = '',
  redirectTo = '/',
  reason = '',
  onClose = null,
}) {
  const navigate = useNavigate();
  const { enterDemoMode, closeLoginPrompt } = useAuth();

  const handleGoSignIn = () => {
    closeLoginPrompt();
    navigate('/login', { state: { from: redirectTo } });
  };

  const handleGoCreateAccount = () => {
    closeLoginPrompt();
    navigate('/signup', { state: { from: redirectTo } });
  };

  const handleTryDemo = async () => {
    await enterDemoMode();
    closeLoginPrompt();
    if (redirectTo && redirectTo.startsWith('/')) {
      navigate(redirectTo);
    }
  };

  return (
    <div className="relative w-full max-w-md mx-auto glass-3 p-6 sm:p-8 rounded-2xl border border-[#3C7BEA]/40 shadow-[0_24px_64px_rgba(0,0,0,0.88)] space-y-6 animate-fade-up">
      {/* Subtle cobalt hairline */}
      <div className="-mt-6 sm:-mt-8 -mx-6 sm:-mx-8 mb-2 h-[1px] bg-gradient-to-r from-transparent via-[#3C7BEA]/70 to-transparent" />

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close login prompt"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#A3ADC2] hover:text-[#F2F5FB] hover:bg-white/[0.06] transition-colors"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
      )}

      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl bg-[#1558c9]/20 border border-[#3C7BEA]/40 flex items-center justify-center text-[#6C9CF5] shrink-0">
          <Lock className="w-5 h-5" strokeWidth={1.75} />
        </div>

        <div className="space-y-1.5 pr-4">
          {featureName && (
            <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-mono uppercase tracking-wider bg-[#1558c9]/20 text-[#6C9CF5] border border-[#3C7BEA]/30">
              {featureName}
            </span>
          )}
          <h2 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB] leading-tight">
            Login Required
          </h2>
        </div>
      </div>

      <p className="text-sm text-[#A3ADC2] leading-relaxed">
        {reason ||
          'Please sign in or create an account to access this feature and manage your virtual portfolio.'}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={handleGoSignIn}
          className="h-11 px-4 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_2px_14px_rgba(212,255,36,0.22)] transition-all"
        >
          <LogIn className="w-4 h-4" strokeWidth={2} />
          <span>Sign In</span>
        </button>

        <button
          type="button"
          onClick={handleGoCreateAccount}
          className="h-11 px-4 rounded-xl glass-2 hover:border-[#3C7BEA]/55 text-[#F2F5FB] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all"
        >
          <UserPlus className="w-4 h-4 text-[#6C9CF5]" strokeWidth={1.75} />
          <span>Create Account</span>
        </button>
      </div>

      <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs">
        <span className="text-[#6B7690]">Just exploring simulated tools?</span>
        <button
          type="button"
          onClick={handleTryDemo}
          className="inline-flex items-center gap-1.5 text-[#F5B84B] hover:text-[#F2F5FB] font-medium transition-colors"
        >
          <FlaskConical className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Try Demo Mode</span>
        </button>
      </div>
    </div>
  );
}

export function LoginRequiredModal() {
  const { loginPrompt, closeLoginPrompt } = useAuth();

  useEffect(() => {
    if (!loginPrompt.isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeLoginPrompt();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [loginPrompt.isOpen, closeLoginPrompt]);

  if (!loginPrompt.isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Login Required"
      className="fixed inset-0 z-50 p-4 flex items-center justify-center bg-[#030407]/82 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeLoginPrompt();
        }
      }}
    >
      <LoginRequiredCard
        featureName={loginPrompt.featureName}
        redirectTo={loginPrompt.redirectTo}
        reason={loginPrompt.reason}
        onClose={closeLoginPrompt}
      />
    </div>
  );
}

export default LoginRequiredModal;
