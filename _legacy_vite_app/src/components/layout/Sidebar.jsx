import React from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { ShieldAlert, LogOut, LogIn, UserPlus } from 'lucide-react';
import { NAV_SECTIONS } from './navItems.js';
import { useAuth } from '../../hooks/useAuth.js';
import { getUserInitials } from '../../utils/userConstants.js';
import Logo from '../ui/Logo.jsx';

export function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isDemo, hasAccess, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <aside className="hidden md:flex flex-col w-20 lg:w-64 border-r border-white/[0.08] bg-[#030407]/92 backdrop-blur-2xl shrink-0 fixed top-0 left-0 h-screen z-30 transition-all duration-300">
      {/* Brand Header */}
      <div className="h-16 px-4 lg:px-6 flex items-center justify-between border-b border-white/[0.08]">
        <NavLink to="/" className="flex items-center gap-2 group">
          <Logo size="md" showWordmark={true} className="hidden lg:inline-flex" />
          <Logo size="md" showWordmark={false} className="lg:hidden" />
        </NavLink>
      </div>

      {/* Nav Sections & Items */}
      <div className="flex-1 py-5 px-3 lg:px-4 space-y-6 overflow-y-auto">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            <div className="hidden lg:block px-3 mb-1.5 text-[10px] font-mono font-medium uppercase tracking-[0.08em] text-[#6B7690]">
              {section.title}
            </div>

            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all group relative ${
                      isActive
                        ? 'bg-[#1558c9]/18 text-[#F2F5FB] font-semibold border border-[#3C7BEA]/30'
                        : 'text-[#A3ADC2] hover:text-[#F2F5FB] hover:bg-white/[0.04] border border-transparent'
                    }`
                  }
                  title={item.label}
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r bg-[#3C7BEA]" />
                      )}
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive ? 'text-[#6C9CF5]' : 'text-[#A3ADC2] group-hover:text-[#F2F5FB]'
                        }`}
                        strokeWidth={1.5}
                      />
                      <span className="hidden lg:inline font-sans truncate">{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </div>

      {/* User Account / Demo Mode / Logged-out Footer */}
      <div className="p-3 lg:p-4 border-t border-white/[0.08] space-y-2.5">
        {hasAccess && user ? (
          <div
            className={`p-2 lg:p-2.5 rounded-xl bg-white/[0.03] border flex items-center justify-between group ${
              isDemo ? 'border-[#F5B84B]/35' : 'border-white/[0.08]'
            }`}
          >
            <Link
              to="/profile"
              className="flex items-center gap-2.5 min-w-0"
              title={isDemo ? 'View Demo Mode details' : 'View account profile'}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono font-medium text-[11px] shrink-0 ${
                  isDemo
                    ? 'bg-[#F5B84B]/20 border border-[#F5B84B]/40 text-[#F5B84B]'
                    : 'bg-[#1558c9]/20 border border-[#3C7BEA]/35 text-[#6C9CF5]'
                }`}
              >
                {isDemo ? 'DM' : getUserInitials(user.name)}
              </div>
              <div className="hidden lg:flex flex-col min-w-0">
                <span className="text-xs font-medium text-[#F2F5FB] truncate hover:text-[#6C9CF5] transition-colors">
                  {user.name}
                </span>
                <span
                  className={`text-[10px] truncate font-mono ${
                    isDemo ? 'text-[#F5B84B] uppercase font-semibold' : 'text-[#6B7690]'
                  }`}
                >
                  {isDemo ? 'Simulated Demo' : user.experienceLevel}
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              title={isDemo ? 'Exit Demo Mode' : 'Log out'}
              aria-label={isDemo ? 'Exit Demo Mode' : 'Log out'}
              className="hidden lg:flex p-1.5 rounded-lg text-[#6B7690] hover:text-[#FF5C70] hover:bg-[#FF5C70]/12 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Link
              to="/login"
              state={{ from: `${location.pathname}${location.search}` }}
              title="Sign In"
              className="w-full p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[#F2F5FB] text-xs font-medium flex items-center justify-center lg:justify-start gap-2.5 transition-all"
            >
              <LogIn className="w-3.5 h-3.5 text-[#6C9CF5] shrink-0" strokeWidth={1.5} />
              <span className="hidden lg:inline">Sign In</span>
            </Link>
            <Link
              to="/signup"
              state={{ from: `${location.pathname}${location.search}` }}
              title="Create Account"
              className="w-full p-2 rounded-xl bg-[#1558c9]/18 hover:bg-[#1558c9]/28 border border-[#3C7BEA]/35 text-[#6C9CF5] hover:text-[#F2F5FB] text-xs font-medium flex items-center justify-center lg:justify-start gap-2.5 transition-all"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#d4ff24] shrink-0" strokeWidth={1.5} />
              <span className="hidden lg:inline">Create Account</span>
            </Link>
          </div>
        )}

        {/* Quiet Educational Disclosure */}
        <div className="px-1 text-center lg:text-left">
          <div className="hidden lg:flex items-center gap-1.5 text-[10px] font-mono text-[#6B7690] mb-0.5">
            <ShieldAlert className="w-3 h-3 text-[#F5B84B]" strokeWidth={1.5} />
            <span>Academic Demonstration</span>
          </div>
          <p className="hidden lg:block text-[9.5px] text-[#6B7690] font-mono leading-tight">
            Snapshot data · Not financial advice
          </p>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
