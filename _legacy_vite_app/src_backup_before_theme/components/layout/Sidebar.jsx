import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { ShieldAlert, LogIn, LogOut } from 'lucide-react';
import { NAV_SECTIONS } from './navItems.js';
import { useAuth } from '../../hooks/useAuth.js';
import { getUserInitials } from '../../lib/authStore.js';
import Logo from '../ui/Logo.jsx';

export function Sidebar() {
  const { user, isAuthenticated, logout, openAuthModal } = useAuth();

  return (
    <aside className="hidden md:flex flex-col w-20 lg:w-64 border-r border-white/[0.06] bg-[#070C09]/92 backdrop-blur-2xl shrink-0 h-screen sticky top-0 z-30 transition-all duration-300">
      {/* Brand Header */}
      <div className="h-16 px-4 lg:px-6 flex items-center justify-between border-b border-white/[0.06]">
        <NavLink to="/" className="flex items-center gap-2 group">
          <Logo size="md" showWordmark={true} className="hidden lg:inline-flex" />
          <Logo size="md" showWordmark={false} className="lg:hidden" />
        </NavLink>
      </div>

      {/* Nav Sections & Items */}
      <div className="flex-1 py-5 px-3 lg:px-4 space-y-6 overflow-y-auto">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            <div className="hidden lg:block px-3 mb-1.5 text-[10px] font-mono font-medium uppercase tracking-[0.08em] text-[#66726B]">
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
                        ? 'bg-white/[0.06] text-[#EDEFE9] font-semibold border border-white/10'
                        : 'text-[#9AA59E] hover:text-[#EDEFE9] hover:bg-white/[0.03] border border-transparent'
                    }`
                  }
                  title={item.label}
                >
                  {({ isActive }) => (
                    <>
                      {/* Quiet 2px emerald indicator bar for active item */}
                      {isActive && (
                        <span className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r bg-[#2BD48D]" />
                      )}
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive ? 'text-[#2BD48D]' : 'text-[#9AA59E] group-hover:text-[#EDEFE9]'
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

      {/* User Session & Compact Quiet Footer */}
      <div className="p-3 lg:p-4 border-t border-white/[0.06] space-y-2.5">
        {isAuthenticated && user ? (
          <div className="p-2 lg:p-2.5 rounded-xl bg-white/[0.025] border border-white/[0.06] flex items-center justify-between group">
            <Link
              to="/profile"
              className="flex items-center gap-2.5 min-w-0"
              title="View Account Profile"
            >
              <div className="relative shrink-0">
                <div className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/10 flex items-center justify-center font-mono font-medium text-[11px] text-[#EDEFE9]">
                  {getUserInitials(user.name)}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#2BD48D]" />
              </div>
              <div className="hidden lg:flex flex-col min-w-0">
                <span className="text-xs font-medium text-[#EDEFE9] truncate hover:text-[#2BD48D] transition-colors">
                  {user.name}
                </span>
                <span className="text-[10px] text-[#66726B] truncate font-mono">
                  {user.role ? user.role.split(' ')[0] : 'Trader'}
                </span>
              </div>
            </Link>

            <button
              onClick={() => logout()}
              title="Sign Out"
              aria-label="Sign Out"
              className="hidden lg:flex p-1 rounded-lg text-[#66726B] hover:text-[#F0716B] hover:bg-[#F0716B]/10 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => openAuthModal('signin')}
            className="w-full p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] text-[#EDEFE9] text-xs font-medium flex items-center justify-center lg:justify-start gap-2.5 transition-all group"
          >
            <LogIn className="w-3.5 h-3.5 text-[#2BD48D] shrink-0" strokeWidth={1.5} />
            <span className="hidden lg:inline text-xs">Sign In / Access</span>
          </button>
        )}

        {/* Quiet Educational Disclosure */}
        <div className="px-1 text-center lg:text-left">
          <div className="hidden lg:flex items-center gap-1.5 text-[10px] font-mono text-[#66726B] mb-0.5">
            <ShieldAlert className="w-3 h-3 text-[#D6B98A]" strokeWidth={1.5} />
            <span>Academic Demonstration</span>
          </div>
          <p className="hidden lg:block text-[9.5px] text-[#66726B] font-mono leading-tight">
            Snapshot data · Not financial advice
          </p>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
