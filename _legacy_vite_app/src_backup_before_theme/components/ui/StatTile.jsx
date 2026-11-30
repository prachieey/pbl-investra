import React from 'react';

/**
 * Editorial Metric Tile
 * Overline label, large Instrument Serif or JetBrains Mono value, and quiet delta/subtext.
 */
export function StatTile({
  label,
  value,
  subtext,
  change,
  isPositive,
  icon: Icon,
  className = '',
}) {
  return (
    <div className={`glass-1 flex flex-col p-5 rounded-card relative overflow-hidden ${className}`}>
      {/* Label and optional accent icon */}
      <div className="flex items-center justify-between text-xs text-[#9AA59E] mb-2 font-mono uppercase tracking-[0.06em]">
        <span>{label}</span>
        {Icon && (
          <div className="w-6 h-6 rounded-lg bg-[#2BD48D]/10 border border-[#2BD48D]/20 flex items-center justify-center text-[#2BD48D]">
            <Icon className="w-3.5 h-3.5" strokeWidth={1.5} />
          </div>
        )}
      </div>

      {/* Hero Metric Value */}
      <div className="font-serif text-2xl sm:text-3xl font-normal text-[#EDEFE9] tabular-nums tracking-tight">
        {value}
      </div>

      {/* Subtext and Delta */}
      {(subtext || change !== undefined) && (
        <div className="mt-2 flex items-center gap-2 text-xs">
          {change !== undefined && (
            <span
              className={`font-mono font-medium px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                isPositive
                  ? 'bg-[#2BD48D]/10 text-[#2BD48D]'
                  : 'bg-[#F0716B]/10 text-[#F0716B]'
              }`}
            >
              {change}
            </span>
          )}
          {subtext && <span className="text-[#9AA59E] text-xs truncate">{subtext}</span>}
        </div>
      )}
    </div>
  );
}

export default StatTile;
