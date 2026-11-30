import React from 'react';

/**
 * Metric display tile with label, formatted value, trend, and optional icon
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
    <div className={`flex flex-col p-4 rounded-xl bg-[#0E0F14]/80 border border-white/[0.08] backdrop-blur-xl shadow-sm ${className}`}>
      <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
        <span>{label}</span>
        {Icon && (
          <div className="w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center text-[#00F2FE]">
            <Icon className="w-3.5 h-3.5" />
          </div>
        )}
      </div>
      
      <div className="text-xl lg:text-2xl font-bold font-heading text-slate-100 tabular-nums">
        {value}
      </div>

      {(subtext || change !== undefined) && (
        <div className="mt-1 flex items-center gap-1.5 text-xs">
          {change !== undefined && (
            <span
              className={`font-semibold tabular-nums ${
                isPositive ? 'text-[#00F5A0]' : 'text-[#FF3366]'
              }`}
            >
              {change}
            </span>
          )}
          {subtext && <span className="text-slate-400">{subtext}</span>}
        </div>
      )}
    </div>
  );
}

export default StatTile;
