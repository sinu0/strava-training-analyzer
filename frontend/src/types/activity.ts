import type { ApiShape, Schemas } from '@/types/schema';
export type ActivitySummary = ApiShape<Schemas['ActivitySummaryDto'], {
  /** Trainer or virtual ride; older API responses lack it. */
  indoor?: boolean;
  elevationGainM: number | null;
  avgHeartrate: number | null;
  avgPowerW: number | null;
  avgSpeedMs: number | null;
  calories: number | null;
  summaryPolyline?: string | null;
  photoUrls?: string[] | null;
  primaryBenefit?: string | null;
  trainingScore?: number | null;
  segmentCount?: number;
  newRecordCount?: number;
  deviceWatts?: Schemas['ActivitySummaryDto']['deviceWatts'];
}>;

export type ActivityLap = ApiShape<Schemas['LapDto'], {
  name?: string;
  startIndex: number | null;
  endIndex: number | null;
  avgSpeedMs: number | null;
  maxSpeedMs: number | null;
  avgHeartrate: number | null;
  maxHeartrate: number | null;
  avgPowerW: number | null;
  maxPowerW: number | null;
  avgCadence: number | null;
  totalElevationGain: number | null;
  normalizedPowerW: number | null;
  variabilityIndex: number | null;
  powerDropPct: number | null;
  intensityClass: string | null;
}>;

export interface GeoJsonGeometry {
  type: string;
  coordinates: number[][];
}

export interface GeoJsonFeature {
  type: string;
  geometry?: GeoJsonGeometry;
  properties?: Record<string, string>;
  features?: GeoJsonFeature[];
}

export type ActivityHeatmapBounds = ApiShape<Schemas['ActivityHeatmapBoundsDto']>;

export type HeatmapSegmentData = ApiShape<Schemas['HeatmapSegmentDto']>;

export type ActivityHeatmapData = ApiShape<Schemas['ActivityHeatmapDto'], {
  segments: HeatmapSegmentData[];
  bounds: ActivityHeatmapBounds | null;
  status: 'ready' | 'rebuilding';
}>;

export type ActivitySummaryPage = ApiShape<Schemas['ActivitySummaryPageDto'], {
  items: ActivitySummary[];
}>;
