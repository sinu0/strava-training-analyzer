import type { ApiShape, Schemas } from '@/types/schema';
export type SegmentSummary = ApiShape<Schemas['SegmentSummaryDto'], {
  activityType?: string | null;
  distanceM?: number | null;
  averageGrade?: number | null;
  maximumGrade?: number | null;
  elevationHighM?: number | null;
  elevationLowM?: number | null;
  startLatitude?: number | null;
  startLongitude?: number | null;
  endLatitude?: number | null;
  endLongitude?: number | null;
  city?: string | null;
  country?: string | null;
  routePolyline?: string | null;
  bestElapsedTimeSec?: number | null;
  latestEffortAt?: string | null;
}>;

export type SegmentEffort = ApiShape<Schemas['SegmentEffortDto'], {
  externalId?: number | null;
  activityName?: string | null;
  startIndex?: number | null;
  endIndex?: number | null;
  elapsedTimeSec?: number | null;
  movingTimeSec?: number | null;
  distanceM?: number | null;
  averagePowerW?: number | null;
  averageHeartrate?: number | null;
  averageSpeedMs?: number | null;
  averageCadence?: number | null;
  elevationGainM?: number | null;
  deviceWatts?: boolean | null;
  differenceToBestSec?: number | null;
  previousBestElapsedTimeSec?: number | null;
  achievementLabel?: string | null;
  routePolyline?: string | null;
}>;

export type SegmentPage = ApiShape<Schemas['SegmentPageDto'], {
  items: SegmentSummary[];
}>;

export type SegmentDetail = ApiShape<Schemas['SegmentDetailDto'], {
  segment: SegmentSummary;
  efforts: SegmentEffort[];
}>;

export type ActivitySegments = ApiShape<Schemas['ActivitySegmentsDto'], {
  routePolyline?: string | null;
  availability: 'AVAILABLE' | 'PENDING' | 'UNAVAILABLE';
  efforts: SegmentEffort[];
}>;

export type SegmentComparisonPoint = ApiShape<Schemas['SegmentComparisonPointDto'], {
  timeSec?: number | null;
  timeDeltaSec?: number | null;
  powerW?: number | null;
  heartrate?: number | null;
  speedMs?: number | null;
  cadence?: number | null;
  altitudeM?: number | null;
  latitude?: number | null;
  longitude?: number | null;
}>;

export type SegmentComparisonSeries = ApiShape<Schemas['SegmentComparisonSeriesDto'], {
  activityName?: string | null;
  elapsedTimeSec?: number | null;
  points: SegmentComparisonPoint[];
}>;

export type SegmentComparison = ApiShape<Schemas['SegmentComparisonDto'], {
  series: SegmentComparisonSeries[];
}>;
