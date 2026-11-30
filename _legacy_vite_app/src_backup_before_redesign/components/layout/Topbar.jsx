import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Search,
  Wallet,
  RefreshCw,
  Info,
  User,
  ChevronDown,
  LogOut,
  Settings,
  Sparkles,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { usePortfolio } from '../../hooks/usePortfolio.js';
import { useAuth } from '../../hooks/useAuth.js';
import { getUserInitials } from '../../lib/authStore.js';
import { formatINR, formatIST } from '../../lib/format.js';
import SnapshotBadge from '../ui/SnapshotBadge.jsx';
import DataStatusModal from '../ui/DataStatusModal.jsx';
import { isUsingMarketSnapshot, marketDataMeta } from '../../data/stocks.js';

const ROUTE_TITLES = {
  '/': 'Executive Market & Portfolio Dashboard',
  '/discover': 'Stock Screener & Market Discovery',
  '/compare': 'Multi-Asset Comparative Analysis',
  '/insights': 'AI-Powered Decision Intelligence',
  '/trading': 'Simulated Paper Trading Sandbox',
  '/finfluencers': 'Finfluencer Credibility & Performance Radar',
  '/login': 'Institutional Terminal Access & Authentication',
  '/signin': 'Institutional Terminal Access & Authentication',
  '/signup': 'Create Quantitative Trading Account',
  '/register': 'Create Quantitative Trading Account',
  '/auth': 'Account & Identity Management',
  '/profile': 'Trader Profile & System Preferences',
};

export function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [topSearch, setTopSearch] = useState('');
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const { metrics, resetPortfolio } = usePortfolio();
  const { user, isAuthenticated, logout, openAuthModal, quickLogin, demoUsers } = useAuth();

  // Close dropdown on click outside or escape key
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  let currentTitle = ROUTE_TITLES[location.pathname];
  if (!currentTitle) {
    if (location.pathname.startsWith('/discover/')) {
      const sym = location.pathname.split('/')[2];
      currentTitle = `${sym ? sym.toUpperCase() : 'Stock'} — In-Depth Analysis & Intelligence`;
    } else if (location.pathname.startsWith('/finfluencers/')) {
      currentTitle = 'Finfluencer Credibility Profile & Call Audit';
    } else {
      currentTitle = '404 — Page Not Found';
    }
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (topSearch.trim()) {
      navigate(`/discover?q=${encodeURIComponent(topSearch.trim())}`);
      setTopSearch('');
    } else {
      navigate('/discover');
    }
  };

  const handleLogout = () => {
    setIsUserMenuOpen(false);
    logout();
  };

  const handleQuickSwitch = (demoEmail) => {
    quickLogin(demoEmail);
    setIsUserMenuOpen(false);
  };

  return (
    <header className="h-18 px-4 lg:px-8 border-b border-white/[0.08] bg-[#07080B]/85 backdrop-blur-xl sticky top-0 z-20 flex items-center justify-between gap-4">
      {/* Page Title */}
      <div className="flex flex-col min-w-0">
        <h1 className="text-sm md:text-base lg:text-lg font-bold font-heading text-slate-100 truncate">
          {currentTitle}
        </h1>
        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-slate-400 truncate max-w-full">
          <span>
            Source: {isUsingMarketSnapshot ? 'Yahoo Finance (unofficial)' : 'Simulated fallback'}
          </span>
          <span className="text-slate-600">•</span>
          <span className="truncate">
            As of {formatIST(marketDataMeta.fetchedAt)}
          </span>
          <span className="text-slate-600 hidden sm:inline">•</span>
          <span className="text-slate-400 hidden sm:inline">Delayed / end-of-day, not live</span>
          <button
            onClick={() => setIsStatusOpen(true)}
            title="View market data snapshot status and refresh instructions"
            aria-label="View market data snapshot status"
            className="p-0.5 rounded text-[#00F2FE] hover:text-white hover:bg-white/10 transition-colors ml-0.5"
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3 lg:gap-4 shrink-0">
        {/* Interactive Search Box */}
        <form onSubmit={handleSearchSubmit} className="hidden xl:flex items-center relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={topSearch}
            onChange={(e) => setTopSearch(e.target.value)}
            placeholder="Search NSE stocks (e.g. RELIANCE)..."
            aria-label="Search NSE stocks"
            className="w-48 lg:w-64 pl-9 pr-10 py-1.5 rounded-xl text-xs bg-[#0E0F14] border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-white/40 focus:ring-1 focus:ring-white/20 transition-all"
          />
          <kbd className="absolute right-2.5 px-1.5 py-0.5 text-[10px] text-slate-400 bg-white/5 border border-white/10 rounded pointer-events-none">
            ↵
          </kbd>
        </form>

        {/* Market Data Snapshot / Fallback Badge */}
        <SnapshotBadge
          isFallback={!isUsingMarketSnapshot}
          onClick={() => setIsStatusOpen(true)}
        />

        {/* Virtual Wallet Balance Chip */}
        <div
          className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0E0F14] border border-white/10 backdrop-blur-xl shadow-sm text-xs"
          title="Virtual Cash available in your simulated portfolio"
        >
          <div className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center text-[#00F2FE] shrink-0">
            <Wallet className="w-3.5 h-3.5" />
          </div>
          <div className="flex flex-col text-left">
            <span className="text-[10px] text-slate-400 leading-none">Virtual Cash</span>
            <span className="font-heading font-bold text-white tabular-nums leading-tight">
              {formatINR(metrics.cash)}
            </span>
          </div>
        </div>

        {/* Quick Reset Button if balance changed */}
        <button
          onClick={() => {
            if (window.confirm('Reset simulated portfolio back to ₹10,00,000 virtual cash?')) {
              resetPortfolio();
            }
          }}
          className="hidden sm:block p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 border border-transparent hover:border-white/15 transition-colors"
          title="Reset simulated wallet to ₹10,00,000"
          aria-label="Reset wallet"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>

        {/* User Identity & Auth Dropdown / Button */}
        {isAuthenticated && user ? (
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setIsUserMenuOpen((prev) => !prev)}
              className="flex items-center gap-2 p-1 sm:px-2.5 sm:py-1 rounded-xl bg-[#0E0F14] hover:bg-[#14151C] border border-white/10 hover:border-white/20 transition-all text-left group"
              aria-expanded={isUserMenuOpen}
              aria-haspopup="true"
              aria-label="User account menu"
            >
              <div className="relative shrink-0">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-white/20 to-white/5 border border-white/20 flex items-center justify-center font-bold font-mono text-[11px] text-white">
                  {getUserInitials(user.name)}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#00F5A0] ring-2 ring-[#07080B]" />
              </div>
              <div className="hidden md:flex flex-col">
                <span className="text-xs font-bold text-slate-100 leading-tight max-w-[100px] truncate">
                  {user.name}
                </span>
                <span className="text-[9px] text-[#00F2FE] font-mono leading-none truncate">
                  {user.plan || 'Pro Terminal'}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-transform" />
            </button>

            {/* Dropdown Menu */}
            {isUserMenuOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-[#0E0F14]/95 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.9)] p-2.5 z-50 space-y-2 animate-fade-up">
                {/* User Header */}
                <div className="p-3 rounded-xl bg-[#050507] border border-white/[0.08] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-heading font-bold text-xs text-white truncate">
                      {user.name}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#00F2FE]/15 text-[#00F2FE] border border-[#00F2FE]/30">
                      {user.plan || 'Pro Terminal'}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 font-mono truncate">
                    {user.email}
                  </p>
                  <div className="flex items-center gap-1.5 pt-1 text-[10px] text-slate-400">
                    <ShieldCheck className="w-3 h-3 text-[#00F5A0]" />
                    <span>Role: {user.role || 'Active Trader'}</span>
                  </div>
                </div>

                {/* Primary Nav Actions */}
                <div className="space-y-0.5">
                  <Link
                    to="/profile"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#00F2FE]" />
                    <span>Profile & Account Settings</span>
                  </Link>

                  <Link
                    to="/trading"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors"
                  >
                    <TrendingUp className="w-3.5 h-3.5 text-[#00F5A0]" />
                    <span>Paper Trading Sandbox</span>
                  </Link>
                </div>

                {/* Quick Persona Switcher */}
                <div className="pt-1 border-t border-white/[0.08]">
                  <div className="px-2 py-1 flex items-center justify-between text-[10px] font-semibold text-slate-400">
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[#00F2FE]" />
                      Quick Switch Persona
                    </span>
                    <span className="font-mono text-[9px] text-slate-500">1-Click</span>
                  </div>
                  <div className="space-y-1 mt-1">
                    {demoUsers.map((demo) => {
                      const isCurrent = demo.email.toLowerCase() === user.email.toLowerCase();
                      return (
                        <button
                          key={demo.id}
                          type="button"
                          onClick={() => handleQuickSwitch(demo.email)}
                          disabled={isCurrent}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between transition-colors ${
                            isCurrent
                              ? 'bg-white/10 text-white font-bold cursor-default'
                              : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        >
                          <span className="truncate">{demo.name}</span>
                          <span className="text-[9px] font-mono text-slate-500">
                            {isCurrent ? 'Active' : demo.role.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sign Out CTA */}
                <div className="pt-1 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#FF3366] hover:bg-[#FF3366]/15 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={() => openAuthModal('signin')}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm hover:shadow-[0_0_15px_rgba(255,255,255,0.15)] active:scale-95"
            >
              <User className="w-3.5 h-3.5 text-[#00F2FE]" />
              <span>Sign In</span>
            </button>

            <button
              onClick={() => openAuthModal('signup')}
              className="hidden md:flex px-3 py-1.5 rounded-xl bg-[#00F2FE]/15 hover:bg-[#00F2FE]/25 border border-[#00F2FE]/30 text-[#00F2FE] text-xs font-bold items-center gap-1.5 transition-all active:scale-95"
            >
              <span>Register</span>
            </button>
          </div>
        )}
      </div>

      <DataStatusModal isOpen={isStatusOpen} onClose={() => setIsStatusOpen(false)} />
    </header>
  );
}

export default Topbar;
