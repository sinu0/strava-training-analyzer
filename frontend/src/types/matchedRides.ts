import type { ApiShape, Schemas } from '@/types/schema';
export type MatchedRidePoint = ApiShape<Schemas['MatchedRidePointDto'], {
  averageSpeedKmh?: number | null;
  movingTimeSec?: number | null;
  averagePowerW?: number | null;
  averageHeartrate?: number | null;
  normalizedPowerW?: number | null;
  intensityFactor?: number | null;
  relativeEffort?: number | null;
  smoothedSpeedKmh?: number | null;
}>;

export type MatchedRideSummary = ApiShape<Schemas['MatchedRideSummaryDto'], {
  currentSpeedKmh?: number | null;
  changeFromPreviousKmh?: number | null;
  changeFromAverageKmh?: number | null;
  changeFromRecordKmh?: number | null;
  changeFromPreviousBestKmh?: number | null;
  directionVariant: 'SAME' | 'REVERSE';
  trend: MatchedRidePoint[];
}>;

export type RouteGroupDetail = ApiShape<Schemas['RouteGroupDetailDto'], {
  bestSpeedKmh?: number | null;
  averageSpeedKmh?: number | null;
  slowestSpeedKmh?: number | null;
  rides: MatchedRidePoint[];
}>;

export type BackfillStatus = ApiShape<Schemas['BackfillStatusDto'], {
  jobType: 'SEGMENTS' | 'ROUTES';
  rateLimitResetsAt?: string | null;
  retryAt?: string | null;
  attemptCount?: number;
  errorMessage?: string | null;
}>;
