import React from 'react';

/**
 * Small indicator badge explicitly labeling simulated or demo content
 */
export function DemoBadge({
  text = 'Demo data',
  variant = 'default',
  className = '',
}) {
  const isAmber = variant === 'amber' || text.toLowerCase().includes('insight');
  let colorClass = 'bg-[#00F2FE]/10 text-[#00F2FE] border-[#00F2FE]/30 shadow-[0_0_10px_rgba(0,242,254,0.15)]';
  let dotClass = 'bg-[#00F2FE] shadow-[0_0_6px_#00F2FE]';
  if (isAmber) {
    colorClass = 'bg-amber-500/10 text-amber-300 border-amber-500/30';
    dotClass = 'bg-amber-400';
  } else if (variant === 'emerald') {
    colorClass = 'bg-[#00F5A0]/10 text-[#00F5A0] border-[#00F5A0]/30 shadow-[0_0_10px_rgba(0,245,160,0.15)]';
    dotClass = 'bg-[#00F5A0] shadow-[0_0_6px_#00F5A0]';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-tight border backdrop-blur-md select-none ${colorClass} ${className}`}
      title="This dataset is simulated for demonstration and educational purposes only."
    >
      <span
        className={`w-1.5 h-1.5 rounded-full animate-pulse-subtle ${dotClass}`}
      />
      <span>{text}</span>
    </span>
  );
}

export default DemoBadge;
