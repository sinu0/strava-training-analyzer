import type { BackfillStatus } from '@/types/matchedRides';
import type {
  ActivitySegments, SegmentComparison, SegmentDetail, SegmentEffort, SegmentPage, SegmentSummary,
} from '@/types/segments';

import { DEMO_ACTIVITY_ID, DEMO_POLYLINE } from './history';
import { routesBackfillDone } from './matchedRides';

/** Demo data for Strava segments (list, detail, comparison, per-activity efforts). */
export const DEMO_SEGMENT_ID = 4_211_873;

const SEGMENTS: Array<[string, number, number, number, number]> = [
  // name, distance m, avg grade %, efforts, best s
  ['Podjazd Przegorzały', 1_420, 6.1, 38, 262],
  ['Sprint w Tyńcu', 640, 0.4, 52, 58],
  ['Ściana Bielany', 820, 8.7, 21, 214],
  ['Bulwary Wiślane TT', 5_300, 0.2, 64, 498],
  ['Kopiec Kościuszki', 2_150, 4.3, 17, 455],
  ['Pagórki Skawina', 3_800, 1.6, 29, 392],
];

export const segmentSummaries: SegmentSummary[] = SEGMENTS.map(([name, distanceM, averageGrade, effortCount, best], index) => ({
  id: DEMO_SEGMENT_ID + index,
  name,
  activityType: 'Ride',
  distanceM,
  averageGrade,
  maximumGrade: averageGrade * 1.8,
  elevationLowM: 205,
  elevationHighM: Math.round(205 + (distanceM * averageGrade) / 100),
  city: 'Kraków',
  country: 'Polska',
  localFavorite: index === 0 || index === 3,
  routePolyline: DEMO_POLYLINE,
  effortCount,
  bestElapsedTimeSec: best,
  latestEffortAt: `2026-11-${String(10 - index).padStart(2, '0')}T15:40:00Z`,
}));

export const segmentPage: SegmentPage = { items: segmentSummaries, total: segmentSummaries.length, page: 0, size: 30, totalPages: 1 };
export const emptySegmentPage: SegmentPage = { items: [], total: 0, page: 0, size: 30, totalPages: 0 };

/** Filters SegmentsPage sends with no search params. */
export const segmentFilters = { sort: 'recent', page: 0, size: 30 };

export const segmentEfforts: SegmentEffort[] = Array.from({ length: 8 }, (_, index) => {
  const elapsed = [262, 268, 271, 275, 281, 286, 293, 301][index] ?? 300;
  const date = new Date('2026-11-10T15:40:00Z');
  date.setUTCDate(date.getUTCDate() - index * 17);
  return {
    id: `effort-${index + 1}`,
    segmentId: DEMO_SEGMENT_ID,
    segmentName: 'Podjazd Przegorzały',
    activityId: index === 0 ? DEMO_ACTIVITY_ID : `demo-ride-${index + 10}`,
    activityName: index === 0 ? 'Tempo loop Skawina' : `Wieczorna jazda ${index}`,
    startedAt: date.toISOString(),
    sequence: 1,
    elapsedTimeSec: elapsed,
    movingTimeSec: elapsed,
    distanceM: 1_420,
    averagePowerW: Math.round(318 - index * 5),
    averageHeartrate: 168 - index,
    averageSpeedMs: 1_420 / elapsed,
    averageCadence: 82,
    elevationGainM: 87,
    deviceWatts: true,
    personalRank: index + 1,
    differenceToBestSec: elapsed - 262,
    recordAtTime: index === 0,
    previousBestElapsedTimeSec: index === 0 ? 268 : null,
    achievementLabel: index === 0 ? 'PR' : null,
    routePolyline: DEMO_POLYLINE,
  };
});

export const segmentDetail: SegmentDetail = {
  segment: segmentSummaries[0] as SegmentSummary,
  efforts: segmentEfforts,
  backfillStatus: 'COMPLETED',
  personalBestConfirmed: true,
};

/** One aligned effort: 30 points along the climb, `slower` seconds behind the reference at the top. */
function comparisonSeries(effortId: string, activityName: string, startedAt: string, elapsedTimeSec: number, slower: number) {
  return {
    effortId,
    activityId: DEMO_ACTIVITY_ID,
    activityName,
    startedAt,
    elapsedTimeSec,
    points: Array.from({ length: 30 }, (_, index) => ({
      distanceM: Math.round((1_420 / 29) * index),
      timeSec: Math.round((elapsedTimeSec / 29) * index),
      timeDeltaSec: Math.round((slower / 29) * index * 10) / 10,
      powerW: Math.round(318 - slower + Math.sin(index / 3) * 25),
      heartrate: Math.round(155 + index * 0.6),
      speedMs: 1_420 / elapsedTimeSec,
      cadence: 82,
      altitudeM: Math.round(205 + index * 3),
      latitude: 50.0395 + index * 0.00032,
      longitude: 19.8615 + index * 0.00041,
    })),
  };
}

export const segmentComparison: SegmentComparison = {
  segmentId: DEMO_SEGMENT_ID,
  referenceEffortId: 'effort-1',
  distanceM: 1_420,
  series: [comparisonSeries('effort-1', 'Tempo loop Skawina', '2026-11-10T15:40:00Z', 262, 0)],
};

export const activitySegments: ActivitySegments = {
  activityId: DEMO_ACTIVITY_ID,
  routePolyline: DEMO_POLYLINE,
  availability: 'AVAILABLE',
  backfillStatus: 'COMPLETED',
  personalBestConfirmed: true,
  efforts: segmentEfforts.slice(0, 1).concat(
    segmentSummaries.slice(1, 4).map((segment, index) => ({
      ...(segmentEfforts[3] as SegmentEffort), id: `activity-effort-${index}`, segmentId: segment.id, segmentName: segment.name,
      activityId: DEMO_ACTIVITY_ID, sequence: index + 2, personalRank: index + 2, recordAtTime: false, achievementLabel: null,
      distanceM: segment.distanceM, elapsedTimeSec: (segment.bestElapsedTimeSec ?? 60) + 9,
    })),
  ),
};

export const segmentsBackfillDone: BackfillStatus = { ...routesBackfillDone, jobType: 'SEGMENTS', processed: 186, total: 186 };

export const backfillQueries: Array<[readonly unknown[], unknown]> = [
  [['v2', 'analysis-backfill', 'segments'], segmentsBackfillDone],
  [['v2', 'analysis-backfill', 'routes'], routesBackfillDone],
];
