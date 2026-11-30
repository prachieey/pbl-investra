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
        <div className="relative w-14 h-14 rounded-2xl bg-[#080B12] border border-[#3C7BEA]/35 flex items-center justify-center text-[#6C9CF5] mb-5 shadow-[0_0_20px_rgba(21,88,201,0.22)]">
          <Compass className="w-7 h-7" strokeWidth={1.5} />
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#d4ff24] ring-4 ring-[#080B12]" />
        </div>

        <div className="mb-3">
          <DataTag type="rule-based" label="404 · Unmapped Route" />
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl text-[#F2F5FB] mb-3">
          Page <span className="italic font-normal text-[#d4ff24]">Not Found</span>
        </h1>

        <p className="text-xs sm:text-sm text-[#A3ADC2] mb-8 max-w-sm leading-relaxed">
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
