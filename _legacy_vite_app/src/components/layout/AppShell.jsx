import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import MobileNav from './MobileNav.jsx';
import DemoModeBanner from '../auth/DemoModeBanner.jsx';
import LoginRequiredModal from '../auth/LoginRequiredModal.jsx';
import { startLiveMarketPolling } from '../../stores/liveMarketStore.js';

export function AppShell() {
  useEffect(() => {
    return startLiveMarketPolling(30_000);
  }, []);

  return (
    <div className="bg-investra-ambient min-h-screen text-[#F2F5FB] flex flex-row overflow-x-clip selection:bg-[#1558c9]/35 selection:text-white">
      {/* Desktop & Tablet Sidebar (fixed) + matching layout spacer */}
      <Sidebar />
      <div className="hidden md:block w-20 lg:w-64 shrink-0" aria-hidden="true" />

      {/* Main View Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen relative z-10">
        <DemoModeBanner />
        <Topbar />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-12 max-w-7xl w-full mx-auto animate-fade-up">
          <Outlet />
        </main>
      </div>

      {/* Global Login Required Modal for Protected Actions */}
      <LoginRequiredModal />

      {/* Mobile Bottom Navigation */}
      <MobileNav />
    </div>
  );
}

export default AppShell;
