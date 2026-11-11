import type { ActivitySegments, SegmentComparison, SegmentComparisonPoint, SegmentEffort } from '@/types/segments';

import { routePolyline } from './route';

/** Encoded polylines (Google format) of the demo ride and two segments on it. */
export const activityRoutePolyline = 'wrppHwztxBfTngAf^v|A~Wv|A~Wv|AvQv|A~Wv|A';
const riverSprintPolyline = 'o}opHgrrxBf^v|A~Wv|A';
const tyniecClimbPolyline = 'glmpH_yixBvQv|A~Wv|A';

const effort = (overrides: Partial<SegmentEffort>): SegmentEffort => ({
  id: 'effort-1', segmentId: 101, segmentName: 'Bulwary sprint', activityId: 'activity-1',
  activityName: 'Morning tempo', startedAt: '2026-10-18T07:12:00Z', sequence: 0,
  elapsedTimeSec: 248, movingTimeSec: 248, distanceM: 2_140, averagePowerW: 268, averageHeartrate: 158,
  averageSpeedMs: 8.6, averageCadence: 92, elevationGainM: 6, deviceWatts: true, personalRank: 1,
  differenceToBestSec: 0, recordAtTime: true, achievementLabel: 'PR', routePolyline: riverSprintPolyline,
  ...overrides,
});

export const segmentEfforts: SegmentEffort[] = [
  effort({}),
  effort({
    id: 'effort-2', segmentId: 102, segmentName: 'Tyniec climb', sequence: 1, elapsedTimeSec: 412,
    distanceM: 2_600, averagePowerW: 301, averageHeartrate: 167, averageSpeedMs: 6.3, averageCadence: 84,
    elevationGainM: 58, personalRank: 3, differenceToBestSec: 14, recordAtTime: false, achievementLabel: null,
    routePolyline: tyniecClimbPolyline,
  }),
];

export const activitySegments: ActivitySegments = {
  activityId: 'activity-1', routePolyline: activityRoutePolyline, availability: 'AVAILABLE',
  backfillStatus: 'COMPLETED', personalBestConfirmed: true, efforts: segmentEfforts,
};

/** Efforts of one segment over a season, for the progress chart. */
export const segmentHistory: SegmentEffort[] = [262, 255, 259, 251, 248].map((elapsedTimeSec, index) => effort({
  id: `history-${index}`, startedAt: `2026-0${5 + index}-1${index}T07:00:00Z`, elapsedTimeSec,
  personalRank: index === 4 ? 1 : index + 2,
}));

// 101 points per series (0…100 % of the segment), as the backend resamples them.
const series = (effortId: string, startedAt: string, elapsedTimeSec: number, powerBase: number) => ({
  effortId, activityId: `activity-${effortId}`, startedAt, elapsedTimeSec,
  points: Array.from({ length: 101 }, (_, i): SegmentComparisonPoint => {
    const along = (routePolyline.length - 1) * (i / 100);
    const a = routePolyline[Math.floor(along)]!;
    const b = routePolyline[Math.ceil(along)]!;
    const f = along - Math.floor(along);
    return {
      distanceM: i * 21.4, timeSec: (elapsedTimeSec * i) / 100, timeDeltaSec: ((elapsedTimeSec - 248) * i) / 100,
      powerW: powerBase + Math.round(20 * Math.sin(i / 8)), heartrate: 150 + Math.round(i / 10),
      speedMs: 8 + Math.sin(i / 12), cadence: 90, altitudeM: 205 + i * 0.06,
      latitude: a[0] + (b[0] - a[0]) * f, longitude: a[1] + (b[1] - a[1]) * f,
    };
  }),
});

export const segmentComparison: SegmentComparison = {
  segmentId: 101, referenceEffortId: 'effort-1', distanceM: 2_140,
  series: [series('effort-1', '2026-10-18T07:12:00Z', 248, 268), series('history-0', '2026-05-10T07:00:00Z', 262, 245)],
};
