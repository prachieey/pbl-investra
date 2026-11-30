import React from 'react';

/**
 * Quiet demonstration tag adhering to the DataTag visual convention.
 */
export function DemoBadge({ text = 'Demo data', className = '' }) {
  const isAmber =
    text.toLowerCase().includes('sample') ||
    text.toLowerCase().includes('rule') ||
    text.toLowerCase().includes('fictional');

  const dotColor = isAmber ? 'bg-[#F5B84B]' : 'bg-[#8A94AB]';
  const chipStyle = isAmber
    ? 'bg-[#F5B84B]/10 border-[#F5B84B]/25 text-[#F5B84B]'
    : 'bg-white/[0.04] border-white/[0.08] text-[#A3ADC2]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-mono text-[11px] select-none tracking-tight ${chipStyle} ${className}`}
      title="Demonstration data for academic evaluation"
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
      <span>{text}</span>
    </span>
  );
}

export default DemoBadge;
