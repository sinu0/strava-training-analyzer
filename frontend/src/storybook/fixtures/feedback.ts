import type { ActivityFeedback, PendingFeedbackList } from '@/features/feedback/types';
import { feedbackQueryKeys } from '@/features/feedback/useFeedback';

/** Demo data for session RPE (features/feedback). */
export const activityFeedback: ActivityFeedback = {
  activityId: 'demo-ride-1',
  rpe: 6,
  legs: 3,
  sessionLoad: 552,
  source: 'MANUAL',
  note: 'Windy on the way back, legs heavy after the second climb.',
  updatedAt: '2026-11-10T18:42:00Z',
};

export const pendingFeedback: PendingFeedbackList = {
  requiredFrom: '2026-10-01',
  items: [
    { activityId: 'demo-ride-11', name: 'Evening tempo — Kampinos', sportType: 'Ride', startedAt: '2026-11-10T16:05:00Z', movingTimeSec: 5520, distanceM: 52_400 },
    { activityId: 'demo-ride-12', name: 'Zwift — sweet spot 3×12', sportType: 'VirtualRide', startedAt: '2026-11-09T06:30:00Z', movingTimeSec: 3900, distanceM: 31_800 },
    { activityId: 'demo-ride-13', name: 'Gym — legs', sportType: 'WeightTraining', startedAt: '2026-11-08T17:00:00Z', movingTimeSec: 2700, distanceM: 0 },
  ],
};

export const feedbackQueries = (activityId = 'demo-ride-1'): Array<[readonly unknown[], unknown]> => [
  [feedbackQueryKeys.activity(activityId), activityFeedback],
  [feedbackQueryKeys.pending, pendingFeedback],
];
