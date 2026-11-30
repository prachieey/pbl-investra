import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { ShieldAlert, Zap, LogIn, LogOut } from 'lucide-react';
import { NAV_ITEMS } from './navItems.js';
import { useAuth } from '../../hooks/useAuth.js';
import { getUserInitials } from '../../lib/authStore.js';

export function Sidebar() {
  const { user, isAuthenticated, logout, openAuthModal } = useAuth();

  return (
    <aside className="hidden md:flex flex-col w-20 lg:w-64 border-r border-white/[0.08] bg-[#07080B]/90 backdrop-blur-xl shrink-0 h-screen sticky top-0 z-30 transition-all duration-300">
      {/* Brand Header */}
      <div className="h-18 px-4 lg:px-6 flex items-center justify-between border-b border-white/[0.08]">
        <NavLink to="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00F2FE] via-white to-sky-400 flex items-center justify-center text-black shadow-[0_0_22px_rgba(0,242,254,0.4)] group-hover:shadow-[0_0_30px_rgba(0,242,254,0.65)] transition-all">
            <Zap className="w-5 h-5 fill-current" />
          </div>
          <div className="hidden lg:flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="font-heading font-extrabold text-lg tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-[#00F2FE]">
                INVESTRA
              </span>
              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-white/10 text-white border border-white/20 flex items-center gap-1 shadow-[0_0_12px_rgba(255,255,255,0.15)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00F2FE] shadow-[0_0_6px_#00F2FE] animate-pulse" />
                AI
              </span>
            </div>
            <span className="text-[10px] text-slate-400 tracking-wider font-medium uppercase">
              Fintech Intelligence
            </span>
          </div>
        </NavLink>
      </div>

      {/* Nav items */}
      <div className="flex-1 py-6 px-3 lg:px-4 space-y-1.5 overflow-y-auto">
        <div className="hidden lg:block px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Platform Menu
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                  isActive
                    ? 'bg-white/[0.08] text-white border border-white/20 shadow-[0_0_15px_rgba(255,255,255,0.08)] font-semibold'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                }`
              }
              title={item.label}
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110 ${
                      isActive ? 'text-[#00F2FE]' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  />
                  <span className="hidden lg:inline font-medium">{item.label}</span>
                  {isActive && (
                    <span className="hidden lg:block ml-auto w-1.5 h-1.5 rounded-full bg-[#00F2FE] shadow-[0_0_6px_#00F2FE]" />
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </div>

      {/* User Session Tile & Footer */}
      <div className="p-3 lg:p-4 border-t border-white/[0.08] space-y-2.5">
        {isAuthenticated && user ? (
          <div className="p-2 lg:p-2.5 rounded-xl bg-[#0B0C10] border border-white/10 flex items-center justify-between group">
            <Link
              to="/profile"
              className="flex items-center gap-2.5 min-w-0"
              title="View Account Profile"
            >
              <div className="relative shrink-0">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-white/20 to-white/5 border border-white/20 flex items-center justify-center font-bold font-mono text-xs text-white">
                  {getUserInitials(user.name)}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#00F5A0] ring-2 ring-[#0B0C10]" />
              </div>
              <div className="hidden lg:flex flex-col min-w-0">
                <span className="text-xs font-bold text-white truncate hover:text-[#00F2FE] transition-colors">
                  {user.name}
                </span>
                <span className="text-[10px] text-slate-400 truncate font-mono">
                  {user.role ? user.role.split(' ')[0] : 'Trader'}
                </span>
              </div>
            </Link>

            <button
              onClick={() => logout()}
              title="Sign Out"
              aria-label="Sign Out"
              className="hidden lg:flex p-1.5 rounded-lg text-slate-500 hover:text-[#FF3366] hover:bg-[#FF3366]/15 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => openAuthModal('signin')}
            className="w-full p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white text-xs font-semibold flex items-center justify-center lg:justify-start gap-2.5 transition-all group"
          >
            <LogIn className="w-4 h-4 text-[#00F2FE] shrink-0 group-hover:scale-110 transition-transform" />
            <span className="hidden lg:inline">Sign In / Register</span>
          </button>
        )}

        {/* Info Box */}
        <div className="rounded-xl p-2.5 lg:p-3 bg-[#0B0C10] border border-white/[0.08] text-center lg:text-left">
          <div className="flex items-center justify-center lg:justify-start gap-1.5 text-[11px] text-slate-200 font-medium mb-1">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-[#00F2FE]" />
            <span className="hidden lg:inline">Academic Prototype</span>
          </div>
          <p className="text-[10px] text-slate-400 leading-tight">
            Market data: delayed snapshot • News: sample data • Not financial advice
          </p>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
