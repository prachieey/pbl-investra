import React from 'react';
import { AlertTriangle } from 'lucide-react';

/**
 * Data provenance badge distinguishing real build-time market snapshots
 * from simulated fallback data.
 */
export function SnapshotBadge({
  isFallback = false,
  text,
  onClick,
  className = '',
}) {
  if (isFallback) {
    return (
      <span
        onClick={onClick}
        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium tracking-tight border backdrop-blur-sm select-none bg-amber-500/10 text-amber-300 border-amber-500/30 ${
          onClick ? 'cursor-pointer hover:bg-amber-500/20 transition-colors' : ''
        } ${className}`}
        title="Using simulated fallback dataset because snapshot is unavailable or failed."
      >
        <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
        <span>{text || 'Simulated fallback'}</span>
      </span>
    );
  }

  return (
    <span
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[11px] font-medium tracking-tight border backdrop-blur-sm select-none bg-[#00F2FE]/10 text-[#00F2FE] border-[#00F2FE]/30 shadow-[0_0_12px_rgba(0,242,254,0.2)] ${
        onClick ? 'cursor-pointer hover:bg-[#00F2FE]/20 transition-colors' : ''
      } ${className}`}
      title="Build-time market data snapshot from Yahoo Finance (unofficial). Delayed / end-of-day, not live."
    >
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00F2FE] opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00F2FE] shadow-[0_0_8px_rgba(0,242,254,0.9)]" />
      </span>
      <span>{text || 'Market data snapshot'}</span>
    </span>
  );
}

export default SnapshotBadge;
