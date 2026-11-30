import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Search,
  Wallet,
  User,
  ChevronDown,
  LogOut,
  Settings,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { usePortfolio } from '../../hooks/usePortfolio.js';
import { useAuth } from '../../hooks/useAuth.js';
import { getUserInitials } from '../../lib/authStore.js';
import { formatINR } from '../../lib/format.js';
import DataTag from '../ui/DataTag.jsx';
import DataStatusModal from '../ui/DataStatusModal.jsx';

// Short titles as explicitly required by brand direction
const SHORT_TITLES = {
  '/': 'Dashboard',
  '/discover': 'Discover',
  '/compare': 'Compare',
  '/insights': 'Insights',
  '/trading': 'Paper Trading',
  '/finfluencers': 'Finfluencers',
  '/login': 'Sign In',
  '/signin': 'Sign In',
  '/signup': 'Register',
  '/register': 'Register',
  '/auth': 'Account',
  '/profile': 'Account Settings',
};

export function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [topSearch, setTopSearch] = useState('');
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const { metrics } = usePortfolio();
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

  let currentTitle = SHORT_TITLES[location.pathname];
  if (!currentTitle) {
    if (location.pathname.startsWith('/discover/')) {
      const sym = location.pathname.split('/')[2];
      currentTitle = sym ? sym.toUpperCase() : 'Stock Detail';
    } else if (location.pathname.startsWith('/finfluencers/')) {
      currentTitle = 'Profile Detail';
    } else {
      currentTitle = '404 Not Found';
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
    <header className="h-16 px-4 lg:px-8 border-b border-white/[0.06] bg-[#070C09]/85 backdrop-blur-2xl sticky top-0 z-20 flex items-center justify-between gap-4">
      {/* Left: Page Title in Instrument Serif */}
      <div className="flex items-baseline gap-3 min-w-0">
        <h1 className="font-serif text-2xl lg:text-3xl font-normal text-[#EDEFE9] tracking-tight truncate">
          {currentTitle}
        </h1>
      </div>

      {/* Centre: Command-style Search */}
      <div className="hidden md:flex flex-1 max-w-sm mx-4">
        <form onSubmit={handleSearchSubmit} className="w-full relative">
          <Search className="w-3.5 h-3.5 text-[#66726B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.5} />
          <input
            type="text"
            value={topSearch}
            onChange={(e) => setTopSearch(e.target.value)}
            placeholder="Search equities or sectors..."
            aria-label="Search NSE stocks"
            className="w-full pl-9 pr-9 py-1.5 rounded-xl text-xs bg-white/[0.03] border border-white/[0.06] text-[#EDEFE9] placeholder-[#66726B] focus:outline-none focus:border-[#2BD48D]/40 focus:ring-1 focus:ring-[#2BD48D]/20 transition-all font-sans"
          />
          <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-[#66726B] bg-white/[0.04] border border-white/[0.06] rounded pointer-events-none">
            /
          </kbd>
        </form>
      </div>

      {/* Right: Wallet Chip, Data Provenance Tag, and User Menu */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Compact Data Status Chip */}
        <div
          onClick={() => setIsStatusOpen(true)}
          className="cursor-pointer px-2.5 py-1 rounded-xl bg-white/[0.025] hover:bg-white/[0.05] border border-white/[0.06] hover:border-white/10 transition-colors"
          title="Click to view data provenance disclosures"
        >
          <DataTag type="snapshot" />
        </div>

        {/* Wallet Balance Chip in JetBrains Mono */}
        <div
          className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white/[0.025] border border-white/[0.06] text-xs"
          title="Simulated Paper Trading Capital"
        >
          <Wallet className="w-3.5 h-3.5 text-[#2BD48D]" strokeWidth={1.5} />
          <div className="flex items-baseline gap-1.5">
            <span className="hidden xl:inline text-[10px] text-[#66726B] font-mono uppercase tracking-wider">Cash:</span>
            <span className="font-mono text-xs font-medium text-[#EDEFE9] tabular-nums">
              {formatINR(metrics.cash)}
            </span>
          </div>
        </div>

        {/* User Identity & Auth Dropdown */}
        {isAuthenticated && user ? (
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setIsUserMenuOpen((prev) => !prev)}
              className="flex items-center gap-2 p-1 sm:px-2.5 sm:py-1 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] hover:border-white/15 transition-all text-left group"
              aria-expanded={isUserMenuOpen}
              aria-haspopup="true"
              aria-label="User account menu"
            >
              <div className="relative shrink-0">
                <div className="w-6 h-6 rounded-lg bg-white/[0.06] border border-white/10 flex items-center justify-center font-mono font-medium text-[10px] text-[#EDEFE9]">
                  {getUserInitials(user.name)}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#2BD48D]" />
              </div>
              <div className="hidden lg:flex flex-col">
                <span className="text-xs font-medium text-[#EDEFE9] leading-tight max-w-[90px] truncate">
                  {user.name}
                </span>
                <span className="text-[9px] text-[#2BD48D] font-mono leading-none truncate">
                  {user.plan || 'Terminal'}
                </span>
              </div>
              <ChevronDown className="w-3 h-3 text-[#66726B] group-hover:text-[#EDEFE9] transition-transform" />
            </button>

            {/* Dropdown Menu in Glass-3 */}
            {isUserMenuOpen && (
              <div className="glass-3 absolute right-0 mt-2 w-64 p-2.5 z-50 space-y-2 animate-fade-up">
                {/* User Header */}
                <div className="p-3 rounded-xl bg-black/40 border border-white/[0.06] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-sans font-medium text-xs text-[#EDEFE9] truncate">
                      {user.name}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-medium bg-[#2BD48D]/10 text-[#2BD48D] border border-[#2BD48D]/20">
                      {user.plan || 'Terminal'}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#9AA59E] font-mono truncate">
                    {user.email}
                  </p>
                </div>

                {/* Primary Nav Actions */}
                <div className="space-y-0.5">
                  <Link
                    to="/profile"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#9AA59E] hover:text-[#EDEFE9] hover:bg-white/[0.04] transition-colors font-sans"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#2BD48D]" strokeWidth={1.5} />
                    <span>Account Settings</span>
                  </Link>

                  <Link
                    to="/trading"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#9AA59E] hover:text-[#EDEFE9] hover:bg-white/[0.04] transition-colors font-sans"
                  >
                    <TrendingUp className="w-3.5 h-3.5 text-[#2BD48D]" strokeWidth={1.5} />
                    <span>Paper Trading</span>
                  </Link>
                </div>

                {/* Quick Persona Switcher */}
                <div className="pt-1.5 border-t border-white/[0.06]">
                  <div className="px-2 py-1 flex items-center justify-between text-[10px] font-mono text-[#66726B]">
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[#D6B98A]" strokeWidth={1.5} />
                      Switch Profile
                    </span>
                    <span>1-Click</span>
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
                          className={`w-full text-left px-2.5 py-1 rounded-lg text-[11px] flex items-center justify-between transition-colors ${
                            isCurrent
                              ? 'bg-white/[0.08] text-[#EDEFE9] font-medium cursor-default'
                              : 'text-[#9AA59E] hover:text-[#EDEFE9] hover:bg-white/[0.03]'
                          }`}
                        >
                          <span className="truncate">{demo.name}</span>
                          <span className="text-[9px] font-mono text-[#66726B]">
                            {isCurrent ? 'Active' : demo.role.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sign Out CTA */}
                <div className="pt-1.5 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-sans text-[#F0716B] hover:bg-[#F0716B]/10 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={() => openAuthModal('signin')}
            className="px-3 py-1.5 rounded-xl bg-[#2BD48D]/10 hover:bg-[#2BD48D]/20 border border-[#2BD48D]/25 text-[#2BD48D] text-xs font-sans font-medium flex items-center gap-1.5 transition-all"
          >
            <User className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Sign In</span>
          </button>
        )}
      </div>

      <DataStatusModal isOpen={isStatusOpen} onClose={() => setIsStatusOpen(false)} />
    </header>
  );
}

export default Topbar;
