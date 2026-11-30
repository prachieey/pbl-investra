import {
  LayoutDashboard,
  Compass,
  GitCompareArrows,
  BrainCircuit,
  TrendingUp,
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
      { path: '/insights', label: 'Insights', icon: BrainCircuit },
      { path: '/trading', label: 'Paper Trading', icon: TrendingUp },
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
