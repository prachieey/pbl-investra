/**
 * INVESTRA AI — User Experience Level Constants
 * Defines experience tiers, labels, and tailored onboarding tips.
 */

export const EXPERIENCE_LEVELS = [
  {
    value: 'Beginner',
    label: 'Beginner',
    helper: 'I am just starting to learn about investing.',
    tip: 'New here? Start with Discover, then try a paper trade with virtual money.',
  },
  {
    value: 'Learner',
    label: 'Learner',
    helper: 'I know the basics and want to practise.',
    tip: 'Ready to practise? Compare two large-cap stocks side by side, then test a thesis in Paper Trading.',
  },
  {
    value: 'Student / Project',
    label: 'Student / Project',
    helper: 'I am using this for study or a college project.',
    tip: 'Exploring for study? Click the Snapshot chip in the topbar to inspect data sources and rule-based models.',
  },
  {
    value: 'Experienced',
    label: 'Experienced',
    helper: 'I already invest and want to explore tools.',
    tip: 'Jump into Compare for rebased 90-day curves, or inspect deterministic lexicon scoring in Insights.',
  },
];

export function getDashboardTip(experienceLevel) {
  const match = EXPERIENCE_LEVELS.find((item) => item.value === experienceLevel);
  return match ? match.tip : null;
}

export function getUserInitials(name) {
  if (!name || typeof name !== 'string') return 'IN';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IN';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
