import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FlaskConical, RotateCcw, UserPlus, LogOut, Check } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';

/**
 * Persistent top banner shown exclusively when the user is in Demo Mode,
 * clearly labeling demo data as simulated and isolated from registered accounts.
 */
export function DemoModeBanner() {
  const navigate = useNavigate();
  const { isDemo, resetDemo, logout } = useAuth();
  const [justReset, setJustReset] = useState(false);

  if (!isDemo) return null;

  const handleResetDemo = () => {
    resetDemo();
    setJustReset(true);
    setTimeout(() => setJustReset(false), 2000);
  };

  const handleExitDemo = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <div
      role="region"
      aria-label="Demo mode notice"
      className="px-4 lg:px-8 py-2 bg-[#F5B84B]/12 border-b border-[#F5B84B]/30 text-xs flex flex-wrap items-center justify-between gap-2 z-30"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5B84B]/20 border border-[#F5B84B]/40 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F5B84B] shrink-0">
          <FlaskConical className="w-3 h-3" strokeWidth={1.75} />
          <span>Simulated Demo Mode</span>
        </span>
        <span className="text-[#F2F5FB] text-xs truncate">
          All demo trades and watchlist items are simulated locally and isolated from registered accounts.
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleResetDemo}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] font-medium text-[#A3ADC2] hover:text-[#F2F5FB] transition-colors"
          title="Reset simulated demo holdings, watchlist, and journal"
        >
          {justReset ? (
            <>
              <Check className="w-3 h-3 text-[#d4ff24]" strokeWidth={2} />
              <span className="text-[#d4ff24]">Demo reset</span>
            </>
          ) : (
            <>
              <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
              <span>Reset demo</span>
            </>
          )}
        </button>

        <Link
          to="/signup"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#d4ff24] hover:bg-[#E3FF6B] text-[#030407] text-[11px] font-semibold transition-colors"
        >
          <UserPlus className="w-3 h-3" strokeWidth={1.75} />
          <span>Create Account</span>
        </Link>

        <button
          type="button"
          onClick={handleExitDemo}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FF5C70]/15 hover:bg-[#FF5C70]/25 border border-[#FF5C70]/35 text-[11px] font-medium text-[#FF5C70] transition-colors"
        >
          <LogOut className="w-3 h-3" strokeWidth={1.5} />
          <span>Exit Demo</span>
        </button>
      </div>
    </div>
  );
}

export default DemoModeBanner;
