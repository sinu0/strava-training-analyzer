export interface ActivitySummary {
  id: string;
  externalId: string;
  sportType: string;
  name: string;
  startedAt: string;
  movingTimeSec: number;
  distanceM: number;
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
}

export interface ActivityLap {
  lapIndex: number;
  name?: string;
  startIndex: number | null;
  endIndex: number | null;
  distanceM: number;
  elapsedTimeSec: number;
  movingTimeSec: number;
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
}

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

export interface ActivityHeatmapBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface HeatmapSegmentData {
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
  count: number;
}

export interface ActivityHeatmapData {
  segments: HeatmapSegmentData[];
  segmentCount: number;
  routeCount: number;
  bounds: ActivityHeatmapBounds | null;
  totalDistanceKm: number;
  maxCount: number;
  status: 'ready' | 'rebuilding';
  /** Distinct road length covered, each segment once. */
  uniqueKm: number;
  /** Changes with the aggregate; appended to tile URLs as `?v=`. */
  version: number;
  /** Activities still waiting for a (matched) track. */
  pendingCount: number;
}

export interface ActivitySummaryPage {
  items: ActivitySummary[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}
