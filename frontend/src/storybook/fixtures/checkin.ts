import type { ReadinessData } from '@/types/analytics';
import { localDate } from '@/utils/localDate';

/** Demo readiness for the morning check-in (`useReadiness` → `GET /analytics/readiness`, key `['readiness']`). */
export const readinessWithoutCheckIn: ReadinessData = {
  availability: 'AVAILABLE',
  score: 72,
  level: 'GOOD',
  tsb: 4.5,
  ctl: 68.2,
  atl: 63.7,
};

/** Check-in already submitted today (date computed at render time so the "done" state always shows). */
export const readinessCheckedIn: ReadinessData = {
  ...readinessWithoutCheckIn,
  checkIn: { date: localDate(), sleepQuality: 4, legFreshness: 3, motivation: 5, soreness: 2, scoreAdjustment: 3 },
};

export const readinessQueryKey = ['readiness'] as const;
