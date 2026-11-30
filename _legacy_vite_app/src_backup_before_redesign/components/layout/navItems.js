import {
  LayoutDashboard,
  Compass,
  GitCompareArrows,
  BrainCircuit,
  TrendingUp,
  Users,
} from 'lucide-react';

export const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/discover', label: 'Discover', icon: Compass },
  { path: '/compare', label: 'Compare', icon: GitCompareArrows },
  { path: '/insights', label: 'AI Insights', icon: BrainCircuit },
  { path: '/trading', label: 'Trading', icon: TrendingUp },
  { path: '/finfluencers', label: 'Finfluencers', icon: Users },
];

export default NAV_ITEMS;
