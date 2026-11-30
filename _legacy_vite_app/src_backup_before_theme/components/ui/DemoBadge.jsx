import React from 'react';

/**
 * Quiet demonstration tag adhering to the new DataTag visual convention.
 */
export function DemoBadge({ text = 'Demo data', className = '' }) {
  const isChampagne =
    text.toLowerCase().includes('sample') ||
    text.toLowerCase().includes('rule') ||
    text.toLowerCase().includes('fictional');

  const dotColor = isChampagne ? 'bg-[#D6B98A]' : 'bg-[#9AA59E]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[11px] text-[#9AA59E] select-none tracking-tight ${className}`}
      title="Demonstration data for academic evaluation"
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
      <span>{text}</span>
    </span>
  );
}

export default DemoBadge;
