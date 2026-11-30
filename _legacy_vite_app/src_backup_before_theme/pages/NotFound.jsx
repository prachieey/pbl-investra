import React from 'react';
import { Compass, LayoutDashboard, Search } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import { DataTag } from '../components/ui/DataTag.jsx';

export function NotFound() {
  return (
    <div className="w-full py-16 md:py-24 flex items-center justify-center animate-fade-up">
      <Card
        hoverable={false}
        className="max-w-lg w-full text-center flex flex-col items-center p-8 md:p-12 relative overflow-hidden"
      >
        <div className="w-14 h-14 rounded-2xl bg-[#09120D] border border-white/[0.08] flex items-center justify-center text-[#2BD48D] mb-5 shadow-sm">
          <Compass className="w-7 h-7" strokeWidth={1.5} />
        </div>

        <div className="mb-3">
          <DataTag type="rule-based" label="404 · Unmapped Route" />
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl text-[#EDEFE9] mb-3">
          Page <span className="italic font-normal">Not Found</span>
        </h1>

        <p className="text-xs sm:text-sm text-[#9AA59E] mb-8 max-w-sm leading-relaxed">
          The requested path does not exist in the INVESTRA platform. Return to the dashboard or search listed equities.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full">
          <Button
            to="/"
            variant="primary"
            size="md"
            icon={LayoutDashboard}
            className="w-full sm:w-auto"
          >
            Terminal Dashboard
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
