import type { BackfillStatus, MatchedRidePoint, MatchedRideSummary, RouteGroupDetail } from '@/types/matchedRides';

import { DEMO_ACTIVITY_ID } from './history';

/** Demo data for matched rides (same route ridden repeatedly). */
export const DEMO_ROUTE_GROUP_ID = 'route-group-skawina';

export const matchedRidePoints: MatchedRidePoint[] = Array.from({ length: 12 }, (_, index) => {
  const date = new Date('2026-04-14T15:20:00Z');
  date.setUTCDate(date.getUTCDate() + index * 19);
  const speed = 26.4 + index * 0.28 + Math.sin(index) * 0.7;
  return {
    activityId: index === 11 ? DEMO_ACTIVITY_ID : `matched-ride-${index + 1}`,
    activityName: index === 11 ? 'Tempo loop Skawina' : `Pętla Skawina #${index + 1}`,
    startedAt: date.toISOString(),
    averageSpeedKmh: Number(speed.toFixed(1)),
    movingTimeSec: Math.round((52.4 / speed) * 3600),
    averagePowerW: Math.round(205 + index * 2),
    normalizedPowerW: Math.round((205 + index * 2) * 1.07),
    intensityFactor: Number(((205 + index * 2) * 1.07 / 280).toFixed(2)),
    averageHeartrate: Math.round(150 - index * 0.3),
    relativeEffort: 90 + index * 2,
    similarityPercent: 92 + (index % 4) * 2,
    smoothedSpeedKmh: Number((26.4 + index * 0.28).toFixed(1)),
  };
});

export const matchedRideSummary: MatchedRideSummary = {
  routeGroupId: DEMO_ROUTE_GROUP_ID,
  routeFamilyId: 'route-family-skawina',
  rideCount: matchedRidePoints.length,
  currentRank: 1,
  similarityPercent: 97,
  currentSpeedKmh: 28.1,
  changeFromPreviousKmh: 0.9,
  changeFromAverageKmh: 1.4,
  changeFromRecordKmh: 0.3,
  changeFromPreviousBestKmh: 0.3,
  newRecord: true,
  directionVariant: 'SAME',
  trend: matchedRidePoints,
};

export const routeGroupDetail: RouteGroupDetail = {
  routeGroupId: DEMO_ROUTE_GROUP_ID,
  routeFamilyId: 'route-family-skawina',
  algorithmVersion: 3,
  directionKey: 'CW',
  rideCount: matchedRidePoints.length,
  bestSpeedKmh: 28.1,
  averageSpeedKmh: 27.0,
  slowestSpeedKmh: 25.6,
  rides: matchedRidePoints,
};

export const routesBackfillDone: BackfillStatus = {
  jobType: 'ROUTES', status: 'COMPLETED', processed: 186, total: 186, capability: 'AVAILABLE', updatedAt: '2026-11-10T20:00:00Z',
};

export const matchedRideQueries = (activityId = DEMO_ACTIVITY_ID): Array<[readonly unknown[], unknown]> => [
  [['v2', 'matched-ride', 'activity', activityId], matchedRideSummary],
  [['v2', 'matched-ride', 'group', DEMO_ROUTE_GROUP_ID], routeGroupDetail],
];
