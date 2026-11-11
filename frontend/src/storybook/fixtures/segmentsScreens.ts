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
  ['Przegorzały climb', 1_420, 6.1, 38, 262],
  ['Tyniec sprint', 640, 0.4, 52, 58],
  ['Bielany wall', 820, 8.7, 21, 214],
  ['Vistula embankment TT', 5_300, 0.2, 64, 498],
  ['Kopiec Kościuszki', 2_150, 4.3, 17, 455],
  ['Skawina rollers', 3_800, 1.6, 29, 392],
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
  country: 'Poland',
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
    segmentName: 'Przegorzały climb',
    activityId: index === 0 ? DEMO_ACTIVITY_ID : `demo-ride-${index + 10}`,
    activityName: index === 0 ? 'Tempo loop Skawina' : `Evening ride ${index}`,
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

export const segmentComparison: SegmentComparison = {
  segmentId: DEMO_SEGMENT_ID,
  referenceEffortId: 'effort-1',
  distanceM: 1_420,
  series: [{
    effortId: 'effort-1',
    activityId: DEMO_ACTIVITY_ID,
    activityName: 'Tempo loop Skawina',
    startedAt: '2026-11-10T15:40:00Z',
    elapsedTimeSec: 262,
    points: Array.from({ length: 30 }, (_, index) => ({
      distanceM: Math.round((1_420 / 29) * index),
      timeSec: Math.round((262 / 29) * index),
      timeDeltaSec: 0,
      powerW: Math.round(318 + Math.sin(index / 3) * 25),
      heartrate: Math.round(155 + index * 0.6),
      speedMs: 5.4,
      cadence: 82,
      altitudeM: Math.round(205 + index * 3),
    })),
  }],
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
