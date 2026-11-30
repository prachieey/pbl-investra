import { getIndexSnapshot, isSnapshotAvailable, snapshotMeta } from './snapshotLoader.js';

const fallbackIndices = [
  {
    id: 'nifty-50',
    name: 'NIFTY 50',
    shortName: 'NIFTY',
    value: 24785.40,
    change: 132.80,
    changePercent: 0.54,
    sparkline: [
      24650, 24670, 24660, 24690, 24710, 24695, 24730, 24720, 24745, 24760,
      24750, 24775, 24765, 24780, 24785.40,
    ],
  },
  {
    id: 'sensex',
    name: 'BSE SENSEX',
    shortName: 'SENSEX',
    value: 81151.20,
    change: 415.50,
    changePercent: 0.52,
    sparkline: [
      80700, 80780, 80750, 80890, 80920, 80880, 81010, 80990, 81040, 81080,
      81050, 81120, 81100, 81140, 81151.20,
    ],
  },
  {
    id: 'bank-nifty',
    name: 'BANK NIFTY',
    shortName: 'BANK NIFTY',
    value: 51960.30,
    change: 310.20,
    changePercent: 0.60,
    sparkline: [
      51620, 51680, 51640, 51720, 51780, 51750, 51830, 51810, 51890, 51910,
      51880, 51940, 51920, 51950, 51960.30,
    ],
  },
  {
    id: 'nifty-it',
    name: 'NIFTY IT',
    shortName: 'NIFTY IT',
    value: 42320.10,
    change: -145.60,
    changePercent: -0.34,
    sparkline: [
      42480, 42450, 42490, 42420, 42400, 42380, 42390, 42350, 42370, 42330,
      42340, 42310, 42330, 42300, 42320.10,
    ],
  },
];

export const INDICES = fallbackIndices.map((fallback) => {
  const snap = getIndexSnapshot(fallback.id);

  if (snap && typeof snap.value === 'number' && Number.isFinite(snap.value)) {
    return {
      id: fallback.id,
      name: snap.name || fallback.name,
      shortName: snap.shortName || fallback.shortName,
      ticker: snap.ticker,
      value: snap.value,
      change: snap.change,
      changePercent: snap.changePercent,
      sparkline: snap.sparkline && snap.sparkline.length >= 5 ? snap.sparkline : fallback.sparkline,
      history: snap.history || [],
      lastTradeTime: snap.lastTradeTime,
      isFallback: false,
      dataSource: 'snapshot',
      lastFetchedAt: snapshotMeta.fetchedAt,
    };
  }

  return {
    ...fallback,
    ticker: null,
    isFallback: true,
    dataSource: 'fallback',
    lastTradeTime: null,
    lastFetchedAt: null,
  };
});

export const isUsingIndicesSnapshot = isSnapshotAvailable;

export default INDICES;
