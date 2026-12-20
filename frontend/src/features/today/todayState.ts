import { parseLocalDate } from '@/utils/localDate';

const DAY_MS = 86_400_000;
/** From two weeks without a ride Today speaks of a break instead of missing scores. */
const BREAK_DAYS = 14;

/** Whole weeks since the last ride, or null when there is no ride or the gap is shorter than two weeks. */
export function breakWeeks(asOf: string, lastRideStartedAt?: string | null): number | null {
  if (!lastRideStartedAt) return null;
  // Noon keeps the calendar day stable regardless of the runtime timezone.
  const days = Math.floor((parseLocalDate(asOf).getTime() - Date.parse(lastRideStartedAt)) / DAY_MS);
  return days >= BREAK_DAYS ? Math.floor(days / 7) : null;
}

export type ReadinessBand = 'good' | 'moderate' | 'low';

export function readinessBand(score?: number | null): ReadinessBand | null {
  if (score == null) return null;
  return score >= 70 ? 'good' : score >= 50 ? 'moderate' : 'low';
}
