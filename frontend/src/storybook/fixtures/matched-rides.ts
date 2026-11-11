import type { MatchedRidePoint, MatchedRideSummary } from '@/types/matchedRides';

/** Demo data for matched rides: six rides of the same Sunday loop, the latest one a record. */
const speeds = [27.4, 28.1, 27.9, 29.0, 28.6, 30.2];

export const matchedRideTrend: MatchedRidePoint[] = speeds.map((speed, index) => ({
  activityId: `ride-${index + 1}`,
  activityName: 'Pętla Kampinos',
  startedAt: `2026-${String(5 + index).padStart(2, '0')}-14T07:30:00Z`,
  averageSpeedKmh: speed,
  movingTimeSec: Math.round((62.4 / speed) * 3600),
  averagePowerW: 182 + index * 4,
  averageHeartrate: 146 - index,
  relativeEffort: 88 + index * 3,
  similarityPercent: 94 + (index % 3),
}));

export const matchedRide: MatchedRideSummary = {
  routeGroupId: 'group-kampinos',
  routeFamilyId: 'family-kampinos',
  rideCount: speeds.length,
  currentRank: 1,
  similarityPercent: 96,
  currentSpeedKmh: 30.2,
  changeFromPreviousKmh: 1.6,
  changeFromAverageKmh: 1.7,
  changeFromRecordKmh: 1.2,
  changeFromPreviousBestKmh: 1.2,
  newRecord: true,
  directionVariant: 'SAME',
  trend: matchedRideTrend,
};

export const matchedRideReverseSlower: MatchedRideSummary = {
  ...matchedRide,
  currentRank: 4,
  currentSpeedKmh: 27.9,
  changeFromPreviousKmh: -0.7,
  changeFromAverageKmh: -0.6,
  changeFromRecordKmh: -2.3,
  changeFromPreviousBestKmh: null,
  newRecord: false,
  directionVariant: 'REVERSE',
};

export const matchedRideMissingSpeeds: MatchedRideSummary = {
  ...matchedRide,
  rideCount: 2,
  currentRank: 2,
  currentSpeedKmh: null,
  changeFromPreviousKmh: null,
  changeFromAverageKmh: null,
  changeFromRecordKmh: null,
  changeFromPreviousBestKmh: null,
  newRecord: false,
  trend: matchedRideTrend.slice(0, 2),
};
