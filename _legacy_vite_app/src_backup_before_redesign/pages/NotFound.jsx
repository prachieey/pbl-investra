import React from 'react';
import { Compass, LayoutDashboard, Search } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import DemoBadge from '../components/ui/DemoBadge.jsx';

export function NotFound() {
  return (
    <div className="w-full py-12 md:py-20 flex items-center justify-center animate-fade-up">
      <Card
        hoverable={false}
        className="max-w-lg w-full text-center flex flex-col items-center p-8 md:p-10 border-emerald-500/25 shadow-investra-card relative overflow-hidden"
      >
        {/* Ambient background glow */}
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative mb-6">
          <div className="absolute inset-0 bg-emerald-500/20 rounded-full blur-xl" />
          <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-b from-[#16332A] to-[#0D1F1A] border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
            <Compass className="w-8 h-8" />
          </div>
        </div>

        <div className="mb-2">
          <DemoBadge text="404 Error" variant="amber" />
        </div>

        <h2 className="text-2xl font-bold font-heading text-slate-100 mb-2">
          Page Not Found
        </h2>

        <p className="text-sm text-slate-400 mb-6 max-w-sm leading-relaxed">
          The requested route does not exist in the INVESTRA platform. Use the options below to navigate back to active modules.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full">
          <Button
            to="/"
            variant="primary"
            size="md"
            icon={LayoutDashboard}
            className="w-full sm:w-auto"
          >
            Dashboard
          </Button>

          <Button
            to="/discover"
            variant="secondary"
            size="md"
            icon={Search}
            className="w-full sm:w-auto"
          >
            Discover Stocks
          </Button>
        </div>
      </Card>
    </div>
  );
}

export default NotFound;
