import React from 'react';
import { formatIST } from '../../utils/format.js';
import { STOCKS, marketDataMeta } from '../../data/stocks.js';
import { useMarketData } from '../../hooks/useMarketData.js';

function formatTimeIST(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso)) + ' IST';
  } catch {
    return '';
  }
}

/**
 * Derive dynamic snapshot or live feed label from latest market state.
 */
function getDynamicMarketLabel(liveState) {
  if (liveState?.isLive && liveState?.lastUpdatedAt) {
    const timeStr = formatTimeIST(liveState.lastUpdatedAt);
    const prefix = liveState.marketState === 'REGULAR' ? 'Live' : 'Updated';
    return timeStr ? `${prefix} · ${timeStr}` : prefix;
  }

  const fetchedAt = liveState?.lastUpdatedAt || marketDataMeta?.fetchedAt;
  const sampleHistory = STOCKS?.[0]?.history;
  const latestPoint = Array.isArray(sampleHistory) && sampleHistory.length > 0
    ? sampleHistory[sampleHistory.length - 1]
    : null;
  const latestIso = latestPoint?.isoDate || null;

  if (!fetchedAt) {
    return latestPoint?.date ? `Latest close: ${latestPoint.date}` : 'Delayed snapshot';
  }

  // Format fetchedAt in IST date (YYYY-MM-DD) to compare with latest trading close
  const fetchedIstParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(fetchedAt));

  if (latestIso && latestIso !== fetchedIstParts) {
    const closeDateFormatted = new Date(`${latestIso}T00:00:00Z`).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return `Latest close: ${closeDateFormatted}`;
  }

  const fetchedShort = formatIST(fetchedAt).split(',')[0];
  return `Snapshot · ${fetchedShort}`;
}

/**
 * Quiet data provenance chip: colored dot + mono caption on a subtle tint.
 */
export function DataTag({
  type = 'snapshot',
  label,
  onClick,
  className = '',
}) {
  const liveState = useMarketData();

  let dotColor = 'bg-[#6C9CF5]';
  let chipStyle = 'bg-[#1558c9]/15 border-[#3C7BEA]/25 text-[#6C9CF5]';
  let defaultLabel = 'Delayed snapshot';
  let tooltip = 'Delayed snapshot, not live — click to view data provenance disclosures';

  if (type === 'snapshot') {
    const isLiveRegular = liveState.isLive && liveState.marketState === 'REGULAR';
    dotColor = isLiveRegular ? 'bg-[#d4ff24]' : 'bg-[#6C9CF5]';
    chipStyle = isLiveRegular
      ? 'bg-[#d4ff24]/10 border-[#d4ff24]/30 text-[#d4ff24]'
      : 'bg-[#1558c9]/15 border-[#3C7BEA]/25 text-[#6C9CF5]';
    defaultLabel = getDynamicMarketLabel(liveState);
    tooltip = liveState.isLive
      ? 'Auto-refreshing Yahoo Finance quotes every 30s (some indices may be up to 15 min delayed) — click for details'
      : 'Delayed snapshot, not live — click to view data provenance disclosures';
  } else if (type === 'sample') {
    dotColor = 'bg-[#F5B84B]';
    chipStyle = 'bg-[#F5B84B]/10 border-[#F5B84B]/25 text-[#F5B84B]';
    defaultLabel = 'Sample data';
  } else if (type === 'simulated') {
    dotColor = 'bg-[#8A94AB]';
    chipStyle = 'bg-white/[0.04] border-white/[0.08] text-[#A3ADC2]';
    defaultLabel = 'Simulated';
  } else if (type === 'rule-based') {
    dotColor = 'bg-[#F5B84B]';
    chipStyle = 'bg-[#F5B84B]/10 border-[#F5B84B]/25 text-[#F5B84B]';
    defaultLabel = 'Rule-based';
  }

  const displayLabel = label || defaultLabel;

  return (
    <span
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-mono text-[11px] select-none tracking-tight transition-colors ${chipStyle} ${
        onClick ? 'cursor-pointer hover:border-[#6C9CF5]/50' : ''
      } ${className}`}
      title={tooltip}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
      <span>{displayLabel}</span>
    </span>
  );
}

export default DataTag;
