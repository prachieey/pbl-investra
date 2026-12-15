/**
 * Finfluencers Page (`src/pages/Finfluencers.jsx`) — Route: `/finfluencers`
 *
 * Purpose:
 *   Opens the educational Methodology Demo directly (no tabs, no Profiles directory,
 *   no Call Tracker, no Claim Analyzer). Explains how public stock calls are evaluated
 *   against historical NSE market snapshots using clearly labelled fictional sample data.
 */

import React from 'react';
import { DataTag } from '../components/ui/DataTag.jsx';
import { MethodologyTab } from '../components/finfluencers/MethodologyTab.jsx';

export function Finfluencers() {
  return (
    <div className="space-y-6 animate-fade-up">
      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 mb-1 flex-wrap">
            <h1 className="font-serif text-2xl sm:text-3xl text-[#F2F5FB]">
              Methodology Demo
            </h1>
            <DataTag type="sample" label="Fictional sample · Educational" />
          </div>
          <p className="text-xs text-[#A3ADC2]">
            Transparent walkthrough of how public stock calls are evaluated against historical NSE market snapshots using fictional sample profiles.
          </p>
        </div>
      </div>

      {/* METHODOLOGY DEMO CONTENT */}
      <MethodologyTab />
    </div>
  );
}

export default Finfluencers;
