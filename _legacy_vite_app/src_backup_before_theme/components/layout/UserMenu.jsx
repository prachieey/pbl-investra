import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  LogIn,
  LogOut,
  User,
  Shield,
  ChevronDown,
  Sparkles,
  Check,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { getUserInitials } from '../../lib/authStore.js';

export function UserMenu() {
  const {
    user,
    isAuthenticated,
    openAuthModal,
    logout,
    quickLogin,
    demoUsers,
  } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!isAuthenticated || !user) {
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={() => openAuthModal('signin')}
          className="px-3.5 py-1.5 rounded-xl bg-white text-black font-extrabold hover:bg-slate-100 text-xs shadow-[0_2px_14px_rgba(255,255,255,0.35)] flex items-center gap-1.5 transition-all scale-[1.02] active:scale-[0.98]"
          title="Sign in to your INVESTRA account"
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>Sign In</span>
        </button>
      </div>
    );
  }

  const initials = getUserInitials(user.name);

  return (
    <div className="relative" ref={dropdownRef}>
      {/* User Badge Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 p-1 pl-1.5 pr-2.5 rounded-xl bg-[#0E0F14] border border-white/10 hover:border-white/25 backdrop-blur-xl transition-all group"
        aria-expanded={isOpen}
        aria-haspopup="true"
        title={`${user.name} (${user.role})`}
      >
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-white/20 to-white/5 border border-white/20 flex items-center justify-center font-bold font-mono text-xs text-white shadow-sm shrink-0">
          {initials}
        </div>

        <div className="hidden sm:flex flex-col text-left">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-100 group-hover:text-white leading-tight truncate max-w-[100px] lg:max-w-[130px]">
              {user.name}
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#00F5A0] shadow-[0_0_6px_#00F5A0]" />
          </div>
          <span className="text-[10px] text-slate-400 leading-none truncate max-w-[100px] lg:max-w-[130px]">
            {user.role.split(' ')[0]} Pro
          </span>
        </div>

        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 rounded-2xl glass-3 border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-3 text-xs space-y-3 z-50 animate-fade-up">
          {/* Header */}
          <div className="p-2.5 rounded-xl glass-1 border border-white/[0.06] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#EDEFE9] text-sm">{user.name}</span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono uppercase bg-[#2BD48D]/10 text-[#2BD48D] border border-[#2BD48D]/20">
                {user.plan || 'Pro Terminal'}
              </span>
            </div>
            <p className="text-[11px] text-[#9AA59E] font-mono truncate">{user.email}</p>
            <div className="flex items-center gap-1.5 text-[10px] text-[#9AA59E] pt-0.5">
              <Shield className="w-3 h-3 text-[#2BD48D]" strokeWidth={1.5} />
              <span>Role: {user.role}</span>
            </div>
          </div>

          {/* Quick Persona Switcher */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase text-[#66726B] px-1">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#D6B98A]" strokeWidth={1.5} />
                Switch Demo Persona
              </span>
            </div>

            <div className="space-y-1">
              {demoUsers.map((demo) => {
                const isActive = demo.email.toLowerCase() === user.email.toLowerCase();
                return (
                  <button
                    key={demo.id}
                    onClick={() => {
                      if (!isActive) {
                        quickLogin(demo.email);
                        setIsOpen(false);
                      }
                    }}
                    className={`w-full p-2 rounded-xl text-left flex items-center justify-between transition-all ${
                      isActive
                        ? 'glass-2 text-[#EDEFE9] font-medium border border-[#2BD48D]/30'
                        : 'hover:bg-white/[0.04] text-[#9AA59E] hover:text-[#EDEFE9] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <div className="w-5 h-5 rounded-md bg-[#2BD48D]/15 border border-[#2BD48D]/30 flex items-center justify-center font-mono text-[9px] font-semibold text-[#2BD48D]">
                        {getUserInitials(demo.name)}
                      </div>
                      <div className="truncate">
                        <span className="block text-xs leading-none">{demo.name}</span>
                        <span className="block text-[9px] text-[#66726B] leading-tight">
                          {demo.role}
                        </span>
                      </div>
                    </div>
                    {isActive && <Check className="w-3.5 h-3.5 text-[#2BD48D] shrink-0" strokeWidth={2} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Account Links & Logout */}
          <div className="pt-2 border-t border-white/[0.06] space-y-1">
            <Link
              to="/login"
              onClick={() => setIsOpen(false)}
              className="w-full p-2 rounded-xl text-[#9AA59E] hover:text-[#EDEFE9] hover:bg-white/[0.04] flex items-center gap-2 transition-colors"
            >
              <User className="w-3.5 h-3.5 text-[#2BD48D]" strokeWidth={1.5} />
              <span>Account Credentials &amp; Overview</span>
            </Link>

            <button
              onClick={() => {
                logout();
                setIsOpen(false);
              }}
              className="w-full p-2 rounded-xl text-[#F0716B] hover:bg-[#F0716B]/10 flex items-center gap-2 transition-colors font-medium"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Sign Out of Terminal</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default UserMenu;
