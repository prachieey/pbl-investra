import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Search,
  Wallet,
  UserPlus,
  ChevronDown,
  LogOut,
  User,
  RefreshCw,
  X,
  FlaskConical,
  LogIn,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { STOCKS } from '../../data/stocks.js';
import { usePortfolio } from '../../hooks/usePortfolio.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useMarketData } from '../../hooks/useMarketData.js';
import { getUserInitials } from '../../utils/userConstants.js';
import { formatINR, formatPercent } from '../../utils/format.js';
import DataTag from '../ui/DataTag.jsx';
import DataStatusModal from '../ui/DataStatusModal.jsx';

const SHORT_TITLES = {
  '/': 'Dashboard',
  '/discover': 'Discover',
  '/compare': 'Compare',
  '/insights': 'Insights',
  '/trading': 'Paper Trading',
  '/watchlist': 'Watchlist',
  '/finfluencers': 'Finfluencers',
  '/profile': 'Profile',
};

export function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [topSearch, setTopSearch] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const searchWrapRef = useRef(null);
  const searchInputRef = useRef(null);
  const mobileSearchInputRef = useRef(null);

  const { metrics } = usePortfolio();
  const { user, isDemo, hasAccess, logout } = useAuth();
  const { isRefreshing, refresh, version: marketVersion } = useMarketData();

  const searchMatches = useMemo(() => {
    void marketVersion;
    const q = topSearch.trim().toLowerCase();
    if (!q) return STOCKS.slice(0, 5);
    return STOCKS.filter(
      (s) =>
        s.symbol.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.sector.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [topSearch, marketVersion]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsMenuOpen(false);
      }
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setIsSearchOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
        setIsSearchOpen(false);
        setIsMobileSearchOpen(false);
        if (document.activeElement === searchInputRef.current) {
          searchInputRef.current.blur();
        }
        return;
      }
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        e.preventDefault();
        if (window.innerWidth >= 768 && searchInputRef.current) {
          searchInputRef.current.focus();
          setIsSearchOpen(true);
        } else {
          setIsMobileSearchOpen(true);
          setTimeout(() => mobileSearchInputRef.current?.focus(), 30);
        }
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

  const handleSelectStock = (symbol) => {
    setTopSearch('');
    setIsSearchOpen(false);
    setIsMobileSearchOpen(false);
    navigate(`/discover/${symbol}`);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = topSearch.trim();
    if (q) {
      const exact = STOCKS.find((s) => s.symbol.toLowerCase() === q.toLowerCase());
      if (exact) {
        handleSelectStock(exact.symbol);
        return;
      }
      if (searchMatches.length === 1) {
        handleSelectStock(searchMatches[0].symbol);
        return;
      }
      navigate(`/discover?q=${encodeURIComponent(q)}`);
      setTopSearch('');
      setIsSearchOpen(false);
      setIsMobileSearchOpen(false);
    } else {
      navigate('/discover');
      setIsSearchOpen(false);
      setIsMobileSearchOpen(false);
    }
  };

  const handleLogout = async () => {
    setIsMenuOpen(false);
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="h-16 px-4 lg:px-8 border-b border-white/[0.08] bg-[#030407]/85 backdrop-blur-2xl sticky top-0 z-20 flex items-center justify-between gap-4">
      {/* Left: Page Title in Instrument Serif */}
      <div className="flex items-baseline gap-3 min-w-0">
        <h1 className="font-serif text-2xl lg:text-3xl font-normal text-[#F2F5FB] tracking-tight truncate">
          {currentTitle}
        </h1>
      </div>

      {/* Centre: Command-style Search with Live Autocomplete */}
      <div className="hidden md:flex flex-1 max-w-sm mx-4 relative" ref={searchWrapRef}>
        <form onSubmit={handleSearchSubmit} className="w-full relative">
          <Search
            className="w-3.5 h-3.5 text-[#6B7690] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.5}
          />
          <input
            ref={searchInputRef}
            type="text"
            value={topSearch}
            onFocus={() => setIsSearchOpen(true)}
            onChange={(e) => {
              setTopSearch(e.target.value);
              setIsSearchOpen(true);
            }}
            placeholder="Search equities or sectors..."
            aria-label="Search NSE stocks"
            className="w-full pl-9 pr-9 py-1.5 rounded-xl text-xs bg-white/[0.035] border border-white/[0.08] text-[#F2F5FB] placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA] focus:ring-2 focus:ring-[#3C7BEA]/25 transition-all font-sans"
          />
          <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-[#6B7690] bg-white/[0.04] border border-white/[0.08] rounded pointer-events-none">
            /
          </kbd>
        </form>

        {isSearchOpen && (
          <div className="glass-3 absolute left-0 right-0 top-full mt-2 p-2 z-50 space-y-1">
            <div className="px-2.5 py-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#6B7690]">
              <span>{topSearch.trim() ? 'Matching Equities' : 'Quick Jump'}</span>
              <span>Enter to screen</span>
            </div>
            {searchMatches.length === 0 ? (
              <div className="px-3 py-3 text-xs text-[#A3ADC2] text-center font-sans">
                No stocks match &ldquo;{topSearch.trim()}&rdquo;
              </div>
            ) : (
              searchMatches.map((st) => (
                <button
                  key={st.symbol}
                  type="button"
                  onClick={() => handleSelectStock(st.symbol)}
                  className="w-full px-2.5 py-2 rounded-xl hover:bg-white/[0.06] flex items-center justify-between gap-2 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#F2F5FB]">
                        {st.symbol}
                      </span>
                      <span className="text-[10px] text-[#6B7690] truncate">{st.sector}</span>
                    </div>
                    <p className="text-[11px] text-[#A3ADC2] truncate font-sans">{st.name}</p>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <div className="text-xs text-[#F2F5FB] tabular-nums">
                      {formatINR(st.price, true)}
                    </div>
                    <div
                      className={`text-[10px] tabular-nums ${
                        st.change >= 0 ? 'text-[#d4ff24]' : 'text-[#FF5C70]'
                      }`}
                    >
                      {formatPercent(st.changePercent)}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Right: Mobile Search Trigger, Data Status Chip, Wallet (only when logged in / demo), and Auth Controls */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Mobile Search Button */}
        <button
          type="button"
          onClick={() => {
            setIsMobileSearchOpen((prev) => !prev);
            setTimeout(() => mobileSearchInputRef.current?.focus(), 30);
          }}
          aria-label="Search NSE stocks"
          className="md:hidden p-1.5 rounded-xl bg-white/[0.035] hover:bg-white/[0.07] border border-white/[0.08] text-[#A3ADC2] hover:text-[#F2F5FB] transition-all"
        >
          {isMobileSearchOpen ? (
            <X className="w-4 h-4" strokeWidth={1.5} />
          ) : (
            <Search className="w-4 h-4" strokeWidth={1.5} />
          )}
        </button>

        {/* Compact Data Status Chip + 1-Click Refresh */}
        <div className="hidden sm:flex items-center gap-1.5">
          <div
            onClick={() => setIsStatusOpen(true)}
            className="cursor-pointer transition-opacity hover:opacity-90"
            title="Click to view data provenance disclosures"
          >
            <DataTag type="snapshot" />
          </div>
          <button
            type="button"
            onClick={() => refresh({ force: true })}
            disabled={isRefreshing}
            title="Refresh market prices now"
            aria-label="Refresh market prices"
            className="p-1.5 rounded-xl bg-white/[0.035] hover:bg-white/[0.07] border border-white/[0.08] hover:border-[#3C7BEA]/40 text-[#A3ADC2] hover:text-[#F2F5FB] disabled:opacity-50 transition-all"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#d4ff24]' : ''}`}
              strokeWidth={1.5}
            />
          </button>
        </div>

        {hasAccess && user ? (
          <>
            {/* Wallet Balance Chip (shown only when authenticated or in Demo Mode) */}
            <Link
              to="/trading"
              className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white/[0.035] hover:bg-white/[0.06] border border-white/[0.08] text-xs transition-colors"
              title={isDemo ? 'Simulated Demo Virtual Cash' : 'Your Virtual Paper Trading Cash'}
            >
              <Wallet className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
              <div className="flex items-baseline gap-1.5">
                <span className="hidden xl:inline text-[10px] text-[#6B7690] font-mono uppercase tracking-wider">
                  {isDemo ? 'Demo Cash:' : 'Cash:'}
                </span>
                <span className="font-mono text-xs font-medium text-[#F2F5FB] tabular-nums">
                  {formatINR(metrics.cash)}
                </span>
              </div>
            </Link>

            {/* User / Demo Account Menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                className={`flex items-center gap-2 p-1 sm:px-2.5 sm:py-1 rounded-xl bg-white/[0.035] hover:bg-white/[0.06] border transition-all text-left group ${
                  isDemo
                    ? 'border-[#F5B84B]/40 hover:border-[#F5B84B]/65'
                    : 'border-white/[0.08] hover:border-[#3C7BEA]/40'
                }`}
                aria-expanded={isMenuOpen}
                aria-haspopup="true"
                aria-label="Account menu"
              >
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center font-mono font-semibold text-[10px] shrink-0 ${
                    isDemo
                      ? 'bg-[#F5B84B]/20 border border-[#F5B84B]/40 text-[#F5B84B]'
                      : 'bg-[#1558c9]/20 border border-[#3C7BEA]/35 text-[#6C9CF5]'
                  }`}
                >
                  {isDemo ? 'DM' : getUserInitials(user.name)}
                </div>
                <div className="hidden lg:flex flex-col">
                  <span className="text-xs font-medium text-[#F2F5FB] leading-tight max-w-[110px] truncate">
                    {user.name}
                  </span>
                  <span
                    className={`text-[9px] font-mono leading-none truncate ${
                      isDemo ? 'text-[#F5B84B] uppercase font-semibold' : 'text-[#6C9CF5]'
                    }`}
                  >
                    {isDemo ? 'Simulated Demo' : user.experienceLevel}
                  </span>
                </div>
                <ChevronDown className="w-3 h-3 text-[#6B7690] group-hover:text-[#F2F5FB] transition-transform" />
              </button>

              {isMenuOpen && (
                <div className="glass-3 absolute right-0 mt-2 w-64 p-2.5 z-50 space-y-2 animate-fade-up">
                  {/* Account Summary */}
                  <div className="p-3 rounded-xl bg-[#080B12]/90 border border-white/[0.08] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans font-medium text-xs text-[#F2F5FB] truncate">
                        {user.name}
                      </span>
                      {isDemo ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold uppercase bg-[#F5B84B]/20 text-[#F5B84B] border border-[#F5B84B]/35 shrink-0">
                          <FlaskConical className="w-2.5 h-2.5" />
                          <span>Demo</span>
                        </span>
                      ) : user.isEmailVerified ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-medium bg-[#d4ff24]/15 text-[#d4ff24] border border-[#d4ff24]/30 shrink-0">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          <span>Verified</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-medium bg-[#F5B84B]/15 text-[#F5B84B] border border-[#F5B84B]/30 shrink-0">
                          <AlertTriangle className="w-2.5 h-2.5" />
                          <span>Unverified</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-[#A3ADC2] font-mono truncate">{user.email}</p>
                  </div>

                  {/* Menu Actions */}
                  <div className="space-y-0.5">
                    <Link
                      to="/profile"
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#A3ADC2] hover:text-[#F2F5FB] hover:bg-white/[0.05] transition-colors font-sans"
                    >
                      <User className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
                      <span>{isDemo ? 'Demo Account Info' : 'Profile & Settings'}</span>
                    </Link>

                    {isDemo && (
                      <>
                        <Link
                          to="/signup"
                          onClick={() => setIsMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#d4ff24] hover:bg-[#d4ff24]/10 transition-colors font-sans font-medium"
                        >
                          <UserPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>Create Account</span>
                        </Link>
                        <Link
                          to="/login"
                          onClick={() => setIsMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#A3ADC2] hover:text-[#F2F5FB] hover:bg-white/[0.05] transition-colors font-sans"
                        >
                          <LogIn className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
                          <span>Sign In</span>
                        </Link>
                      </>
                    )}
                  </div>

                  {/* Logout / Exit Demo */}
                  <div className="pt-1.5 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-sans text-[#FF5C70] hover:bg-[#FF5C70]/12 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>{isDemo ? 'Exit Demo Mode' : 'Log out'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          /* Logged-out Auth Controls (No fake wallet or fake session) */
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              state={{ from: `${location.pathname}${location.search}` }}
              className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-medium text-[#F2F5FB] inline-flex items-center gap-1.5 transition-all"
            >
              <LogIn className="w-3.5 h-3.5 text-[#6C9CF5]" strokeWidth={1.5} />
              <span>Sign In</span>
            </Link>

            <Link
              to="/signup"
              state={{ from: `${location.pathname}${location.search}` }}
              className="px-3.5 py-1.5 rounded-xl bg-[#d4ff24] hover:bg-[#E3FF6B] active:bg-[#9CC20E] text-[#030407] text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_2px_12px_rgba(212,255,36,0.22)] transition-all whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Create Account</span>
              <span className="sm:hidden">Sign Up</span>
            </Link>
          </div>
        )}
      </div>

      {/* Mobile Expandable Search Drawer */}
      {isMobileSearchOpen && (
        <div className="md:hidden absolute left-0 right-0 top-16 p-3 bg-[#080B12]/98 backdrop-blur-2xl border-b border-white/[0.08] z-40 space-y-2">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#6B7690] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.5}
            />
            <input
              ref={mobileSearchInputRef}
              type="text"
              value={topSearch}
              onChange={(e) => setTopSearch(e.target.value)}
              placeholder="Search symbol, company, or sector..."
              className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white/[0.04] border border-white/[0.1] text-[#F2F5FB] placeholder-[#6B7690] focus:outline-none focus:border-[#3C7BEA]"
            />
          </form>
          {searchMatches.length > 0 && (
            <div className="divide-y divide-white/[0.05] max-h-56 overflow-y-auto">
              {searchMatches.map((st) => (
                <button
                  key={st.symbol}
                  type="button"
                  onClick={() => handleSelectStock(st.symbol)}
                  className="w-full py-2 px-2 flex items-center justify-between text-xs text-left"
                >
                  <div>
                    <span className="font-mono font-semibold text-[#F2F5FB] mr-2">{st.symbol}</span>
                    <span className="text-[#A3ADC2]">{st.name}</span>
                  </div>
                  <span className="font-mono text-[#F2F5FB] tabular-nums">
                    {formatINR(st.price, true)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <DataStatusModal isOpen={isStatusOpen} onClose={() => setIsStatusOpen(false)} />
    </header>
  );
}

export default Topbar;
