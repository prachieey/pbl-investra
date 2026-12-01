import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import Logo from '../ui/Logo.jsx';

/**
 * Wraps /login and /signup routes.
 * - Users who arrive already authenticated are redirected to their destination or /.
 * - Users who register inside AuthPage stay mounted so they see the registration confirmation
 *   and email verification screen before clicking Continue.
 * - Demo Mode users ARE permitted to visit /login or /signup to switch/register a real account.
 */
export function GuestRoute({ children }) {
  const { isLoading, isAuthenticated } = useAuth();
  const location = useLocation();
  const [enteredAsGuest, setEnteredAsGuest] = useState(false);

  if (!isLoading && !isAuthenticated && !enteredAsGuest) {
    setEnteredAsGuest(true);
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-investra-ambient flex flex-col items-center justify-center p-6 text-[#F2F5FB]">
        <div className="glass-2 px-8 py-7 rounded-2xl border border-white/[0.08] flex flex-col items-center gap-4">
          <Logo size="md" showWordmark={true} />
          <div className="flex items-center gap-2.5 text-xs text-[#A3ADC2] font-mono">
            <Loader2 className="w-4 h-4 animate-spin text-[#6C9CF5]" strokeWidth={1.75} />
            <span>Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  if (isAuthenticated && !enteredAsGuest) {
    const target =
      typeof location.state?.from === 'string' &&
      location.state.from.startsWith('/') &&
      !location.state.from.startsWith('/login') &&
      !location.state.from.startsWith('/signup') &&
      !location.state.from.startsWith('/register')
        ? location.state.from
        : '/';
    return <Navigate to={target} replace />;
  }

  return children;
}

export default GuestRoute;
