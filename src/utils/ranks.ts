import type { CareerStats } from '../types';

const RANKS = [
  { minPts: 0, title: 'Law Clerk' },
  { minPts: 400, title: 'Trial Counsel' },
  { minPts: 1200, title: 'Senior Partner' },
  { minPts: 2500, title: 'Lead Litigator' },
  { minPts: 5000, title: 'Supreme Flipper' },
];

export function getCareerRank(stats: CareerStats) {
  let current = RANKS[0];
  for (const r of RANKS) {
    if (stats.totalPoints >= r.minPts) current = r;
  }
  return current.title;
}
