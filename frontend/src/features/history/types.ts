import type { ActivitySummary } from '@/types/activity';
import type { ApiShape, Schemas } from '@/types/schema';
import type { ActivityTrainingEffect } from '@/types/trainingEffect';

export type HistoryPageResponse = ApiShape<Schemas['ActivitySummaryPageDto'], {
  items: ActivitySummary[];
}>;

export type ActivityMetricValue = ApiShape<Schemas['MetricValueDto'], {
  numericValue?: number | null;
  structuredValue?: Record<string, unknown> | null;
  calculatorVersion?: string | null;
  inputFingerprint?: string | null;
  asOf?: string | null;
  computedAt?: string | null;
}>;

export type ActivityV2Detail = ApiShape<Schemas['ActivityV2DetailDto'], {
  indoor?: boolean;
  description?: string | null;
  elapsedTimeSec?: number | null;
  movingTimeSec?: number | null;
  distanceM?: number | null;
  elevationGainM?: number | null;
  elevationLossM?: number | null;
  avgSpeedMs?: number | null;
  maxSpeedMs?: number | null;
  avgHeartrate?: number | null;
  maxHeartrate?: number | null;
  deviceWatts?: boolean | null;
  avgPowerW?: number | null;
  maxPowerW?: number | null;
  avgCadence?: number | null;
  maxCadence?: number | null;
  calories?: number | null;
  avgTempC?: number | null;
  summaryPolyline?: string | null;
  metrics: ActivityMetricValue[];
  trainingEffect?: ActivityTrainingEffect | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}>;

export type ActivityStreams = ApiShape<Schemas['ActivityStreamsDto'], {
  time?: number[] | null;
  power?: number[] | null;
  heartrate?: number[] | null;
  cadence?: number[] | null;
  altitude?: number[] | null;
  distance?: number[] | null;
  velocity?: number[] | null;
  latitude?: number[] | null;
  longitude?: number[] | null;
}>;
