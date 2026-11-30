import React from 'react';
import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from './navItems.js';

export function MobileNav() {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#070C09]/95 backdrop-blur-2xl border-t border-white/[0.06] px-2 py-2 safe-area-pb">
      <div className="flex items-center justify-around">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-1.5 rounded-xl text-[9.5px] font-medium transition-all ${
                  isActive
                    ? 'text-[#2BD48D] font-semibold'
                    : 'text-[#9AA59E] hover:text-[#EDEFE9]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`p-1 rounded-lg transition-colors ${
                      isActive ? 'bg-[#2BD48D]/10 text-[#2BD48D]' : ''
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.5} />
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
