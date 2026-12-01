import React from 'react';
import { useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { LoginRequiredCard } from './LoginRequiredModal.jsx';

/**
 * Protects private routes (Paper Trading, Portfolio, Watchlist, Trade Journal, Profile).
 * - While hydrating session on page refresh: renders a clean loading indicator.
 * - When logged out: displays the professional "Login Required" prompt with
 *   [Sign In] and [Create Account] buttons that preserve `from` so the user is
 *   redirected right back to this exact feature/page after signing in!
 */
export function ProtectedRoute({ featureName = 'Protected Feature', children }) {
  const { isLoading, hasAccess } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-[#F2F5FB]">
        <div className="glass-2 px-7 py-6 rounded-2xl border border-white/[0.08] flex items-center gap-3 text-xs text-[#A3ADC2] font-mono">
          <Loader2 className="w-4 h-4 animate-spin text-[#6C9CF5]" strokeWidth={1.75} />
          <span>Verifying authentication session...</span>
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    const requestedPath = `${location.pathname}${location.search}`;
    return (
      <div className="py-12 px-2">
        <LoginRequiredCard featureName={featureName} redirectTo={requestedPath} />
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
