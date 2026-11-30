import React from 'react';
import { formatIST } from '../../lib/format.js';
import { marketDataMeta } from '../../data/stocks.js';

/**
 * Minimalist data provenance tag: a tiny colored dot + muted mono caption.
 * Types:
 * - 'snapshot': emerald dot, e.g. "Snapshot · 23 Oct 2026"
 * - 'sample': champagne dot, "Sample data"
 * - 'simulated': sage/slate dot, "Simulated"
 * - 'rule-based': champagne dot, "Rule-based"
 */
export function DataTag({
  type = 'snapshot',
  label,
  onClick,
  className = '',
}) {
  let dotColor = 'bg-[#2BD48D]';
  let defaultLabel = 'Snapshot';

  if (type === 'snapshot') {
    dotColor = 'bg-[#2BD48D] shadow-[0_0_6px_rgba(43,212,141,0.6)]';
    const asOf = marketDataMeta?.fetchedAt ? formatIST(marketDataMeta.fetchedAt).split(',')[0] : '23 Oct 2026';
    defaultLabel = `Snapshot · ${asOf}`;
  } else if (type === 'sample') {
    dotColor = 'bg-[#D6B98A] shadow-[0_0_6px_rgba(214,185,138,0.5)]';
    defaultLabel = 'Sample data';
  } else if (type === 'simulated') {
    dotColor = 'bg-[#9AA59E]';
    defaultLabel = 'Simulated';
  } else if (type === 'rule-based') {
    dotColor = 'bg-[#D6B98A] shadow-[0_0_6px_rgba(214,185,138,0.5)]';
    defaultLabel = 'Rule-based';
  }

  const displayLabel = label || defaultLabel;

  return (
    <span
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 font-mono text-[11px] text-[#9AA59E] select-none tracking-tight transition-colors ${
        onClick ? 'cursor-pointer hover:text-[#EDEFE9]' : ''
      } ${className}`}
      title="View data provenance and honesty disclosures"
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
      <span>{displayLabel}</span>
    </span>
  );
}

export default DataTag;
