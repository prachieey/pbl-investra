import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import MobileNav from './MobileNav.jsx';
import AuthModal from '../auth/AuthModal.jsx';

export function AppShell() {
  return (
    <div className="bg-investra-ambient min-h-screen text-[#EDEFE9] flex flex-row overflow-x-hidden selection:bg-[#2BD48D]/25 selection:text-[#EDEFE9]">
      {/* Desktop & Tablet Sidebar */}
      <Sidebar />

      {/* Main View Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <Topbar />
        
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-12 max-w-7xl w-full mx-auto animate-fade-up">
          <Outlet />
        </main>
      </div>

      {/* Global Authentication Modal */}
      <AuthModal />

      {/* Mobile Bottom Navigation */}
      <MobileNav />
    </div>
  );
}

export default AppShell;
