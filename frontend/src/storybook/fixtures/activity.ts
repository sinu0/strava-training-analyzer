import type { ActivityMetricValue } from '@/features/history/types';
import type { ActivityLap, ActivitySummary, GeoJsonFeature } from '@/types/activity';

/**
 * Story `play` for Leaflet maps: lets the animated `fitBounds` finish before the story unmounts —
 * otherwise Leaflet throws `_leaflet_pos` of an unmounted map (ActivityMap does not `map.stop()` on cleanup).
 */
export const waitForMapAnimation = () => new Promise<void>((resolve) => setTimeout(resolve, 700));

/** ~48 km loop east of Kraków (Google encoded polyline). */
export const demoPolyline =
  'wrppHomuxB_n@y@}b@wD{RuIkF{OuCkWyJw_@uUch@}[so@qWku@sHkx@rHkx@pWku@|[so@tUch@xJw_@tCkWjF{OzRuI|b@wD~m@y@~m@x@|b@vDzRtIjFzOtCjWxJv_@tUbh@|[ro@pWju@rHjx@sHjx@qWju@}[ro@uUbh@yJv_@uCjWkFzO{RtI}b@vD_n@x@';

/** The same loop as GeoJSON (lng, lat order). */
export const demoGeoJson: GeoJsonFeature = {
  type: 'Feature',
  geometry: {
    type: 'LineString',
    coordinates: Array.from({ length: 41 }, (_, i) => {
      const a = (i / 40) * 2 * Math.PI;
      return [19.9366 + 0.05 * (1 - Math.cos(a)), 50.0614 + 0.03 * Math.sin(a)];
    }),
  },
};

export const demoActivity: ActivitySummary = {
  id: 'a-1001',
  externalId: '12873456123',
  sportType: 'Ride',
  name: 'Tempo przez Wieliczkę',
  startedAt: '2026-11-08T08:42:00Z',
  movingTimeSec: 6720,
  distanceM: 52340,
  elevationGainM: 612,
  avgHeartrate: 148,
  avgPowerW: 211,
  avgSpeedMs: 7.79,
  calories: 1380,
  summaryPolyline: demoPolyline,
  primaryBenefit: 'TEMPO',
  trainingScore: 82,
  segmentCount: 7,
  newRecordCount: 2,
};

/** A commute without power meter, heart rate or GPS — every optional field missing. */
export const demoActivityMinimal: ActivitySummary = {
  id: 'a-1002',
  externalId: '12873456999',
  sportType: 'Ride',
  name: 'Dojazd do pracy',
  startedAt: '2026-11-10T06:55:00Z',
  movingTimeSec: 1260,
  distanceM: 8400,
  elevationGainM: null,
  avgHeartrate: null,
  avgPowerW: null,
  avgSpeedMs: null,
  calories: null,
  summaryPolyline: null,
};

// 1 h ride sampled every 5 s: warm-up, 2 × 15 min tempo, cool-down.
const SAMPLE_SEC = 5;
const SAMPLES = 720;
const wave = (i: number, period: number, amp: number) => Math.round(amp * Math.sin((i / period) * 2 * Math.PI));
const isTempo = (i: number) => (i >= 180 && i < 360) || (i >= 400 && i < 580);

export const demoStreams = {
  timeStream: Array.from({ length: SAMPLES }, (_, i) => i * SAMPLE_SEC),
  powerStream: Array.from({ length: SAMPLES }, (_, i) => (isTempo(i) ? 245 : 165) + wave(i, 23, 18)),
  heartrateStream: Array.from({ length: SAMPLES }, (_, i) => Math.min(172, 112 + Math.round(i / 12) + (isTempo(i) ? 14 : 0))),
  cadenceStream: Array.from({ length: SAMPLES }, (_, i) => (isTempo(i) ? 92 : 86) + wave(i, 11, 3)),
  altitudeStream: Array.from({ length: SAMPLES }, (_, i) => 210 + wave(i, 240, 45) + wave(i, 60, 8)),
  velocityStream: Array.from({ length: SAMPLES }, (_, i) => (isTempo(i) ? 9.1 : 7.2) + wave(i, 31, 1) / 2),
  distanceStream: Array.from({ length: SAMPLES }, (_, i) => Math.round(i * SAMPLE_SEC * 8.2)),
};

const lap = (lapIndex: number, startIndex: number, endIndex: number, over: Partial<ActivityLap>): ActivityLap => ({
  lapIndex,
  startIndex,
  endIndex,
  distanceM: 0,
  elapsedTimeSec: (endIndex - startIndex) * SAMPLE_SEC,
  movingTimeSec: (endIndex - startIndex) * SAMPLE_SEC,
  avgSpeedMs: null,
  maxSpeedMs: null,
  avgHeartrate: null,
  maxHeartrate: null,
  avgPowerW: null,
  maxPowerW: null,
  avgCadence: null,
  totalElevationGain: null,
  normalizedPowerW: null,
  variabilityIndex: null,
  powerDropPct: null,
  intensityClass: null,
  ...over,
});

export const demoLaps: ActivityLap[] = [
  lap(0, 0, 180, { name: 'Rozgrzewka', distanceM: 6480, avgSpeedMs: 7.2, maxSpeedMs: 10.1, avgHeartrate: 121, maxHeartrate: 134, avgPowerW: 165, maxPowerW: 240, avgCadence: 86, totalElevationGain: 64, normalizedPowerW: 171, variabilityIndex: 1.04, intensityClass: 'RECOVERY' }),
  lap(1, 180, 360, { name: 'Tempo 1', distanceM: 8190, avgSpeedMs: 9.1, maxSpeedMs: 12.4, avgHeartrate: 151, maxHeartrate: 163, avgPowerW: 246, maxPowerW: 318, avgCadence: 92, totalElevationGain: 88, normalizedPowerW: 252, variabilityIndex: 1.02, powerDropPct: 2.1, intensityClass: 'THRESHOLD' }),
  lap(2, 400, 580, { name: 'Tempo 2', distanceM: 8100, avgSpeedMs: 9.0, maxSpeedMs: 12.0, avgHeartrate: 158, maxHeartrate: 170, avgPowerW: 243, maxPowerW: 305, avgCadence: 91, totalElevationGain: 92, normalizedPowerW: 249, variabilityIndex: 1.03, powerDropPct: 4.8, intensityClass: 'THRESHOLD' }),
  lap(3, 580, 719, { name: 'Schłodzenie', distanceM: 5000, avgSpeedMs: 7.2, maxSpeedMs: 9.4, avgHeartrate: 139, maxHeartrate: 150, avgPowerW: 160, maxPowerW: 220, avgCadence: 85, totalElevationGain: 31, normalizedPowerW: 166, variabilityIndex: 1.04, intensityClass: 'ENDURANCE' }),
];

/** Laps from a ride without a power meter or heart-rate strap. */
export const demoLapsNoSensors: ActivityLap[] = demoLaps.map((item) => ({
  ...item,
  avgPowerW: null, maxPowerW: null, normalizedPowerW: null, variabilityIndex: null, powerDropPct: null,
  avgHeartrate: null, maxHeartrate: null, avgCadence: null, intensityClass: null,
}));

export const demoMetrics: ActivityMetricValue[] = [
  { name: 'training_stress_score', numericValue: 96 },
  { name: 'normalized_power', numericValue: 228 },
  { name: 'intensity_factor', numericValue: 0.82 },
  { name: 'variability_index', numericValue: 1.08 },
  { name: 'efficiency_factor', numericValue: 1.54 },
  { name: 'aerobic_decoupling', numericValue: 3.6 },
  { name: 'trimp', numericValue: 142 },
  // not shown: no numeric value yet
  { name: 'power_fade', numericValue: null },
];
