import React from 'react';
import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from './navItems.js';

export function MobileNav() {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#030407]/95 backdrop-blur-2xl border-t border-white/[0.08] px-1.5 py-2 safe-area-pb">
      <div className="flex items-center justify-around overflow-x-auto no-scrollbar">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-1 rounded-xl text-[9px] font-medium transition-all min-w-[42px] min-h-[44px] ${
                  isActive
                    ? 'text-[#6C9CF5] font-semibold'
                    : 'text-[#A3ADC2] hover:text-[#F2F5FB]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`p-1 rounded-lg transition-colors relative ${
                      isActive ? 'bg-[#1558c9]/20 text-[#6C9CF5]' : ''
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.5} />
                    {isActive && (
                      <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#d4ff24]" />
                    )}
                  </div>
                  <span className="mt-0.5 tracking-tight truncate max-w-[54px] text-center font-sans">
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

export default MobileNav;
