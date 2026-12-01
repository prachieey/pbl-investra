import {
  LayoutDashboard,
  Compass,
  GitCompareArrows,
  BrainCircuit,
  TrendingUp,
  Star,
  Users,
} from 'lucide-react';

export const NAV_SECTIONS = [
  {
    title: 'Markets',
    items: [
      { path: '/', label: 'Dashboard', icon: LayoutDashboard },
      { path: '/discover', label: 'Discover', icon: Compass },
      { path: '/compare', label: 'Compare', icon: GitCompareArrows },
    ],
  },
  {
    title: 'Practice & Alpha',
    items: [
      { path: '/trading', label: 'Paper Trading', icon: TrendingUp },
      { path: '/watchlist', label: 'Watchlist', icon: Star },
      { path: '/insights', label: 'Insights', icon: BrainCircuit },
    ],
  },
  {
    title: 'Research',
    items: [
      { path: '/finfluencers', label: 'Finfluencers', icon: Users },
    ],
  },
];

export const NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items);

export default NAV_ITEMS;
