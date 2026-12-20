import { describe, expect, it } from 'vitest';

import type { MatchedRidePoint, RouteGroupDetail } from '@/types/matchedRides';

import { buildMatchedRidesModel } from '../matchedRidesModel';

const ride = (id: string, speed: number | null, extra: Partial<MatchedRidePoint> = {}): MatchedRidePoint => ({
  activityId: id, activityName: `Ride ${id}`, startedAt: '2026-01-15T10:00:00Z', averageSpeedKmh: speed, similarityPercent: 94.6, ...extra,
});

const group = (rides: MatchedRidePoint[]): RouteGroupDetail => ({
  routeGroupId: 'g', routeFamilyId: 'f', algorithmVersion: 3, directionKey: 'CW', rideCount: rides.length,
  bestSpeedKmh: 27, averageSpeedKmh: 25, slowestSpeedKmh: 22, rides,
});

describe('buildMatchedRidesModel', () => {
  it('compares a slower latest ride with the previous one, the average and the record', () => {
    const model = buildMatchedRidesModel(group([ride('a', 22), ride('b', 27), ride('c', 25.5)]), 'pl-PL');
    expect(model.latest).toMatchObject({ name: 'Ride c', record: null, speed: '25,5' });
    expect(model.latest?.changes).toEqual([
      { key: 'previous', change: '−1,5 km/h', better: false },
      { key: 'average', change: '+0,5 km/h', better: true },
      { key: 'record', change: '−1,5 km/h', better: false },
    ]);
    expect(model).toMatchObject({ rideCount: 3, version: 3, best: '27,0', average: '25,0', slowest: '22,0' });
  });

  it('announces a new record against the prior best', () => {
    const model = buildMatchedRidesModel(group([ride('a', 22), ride('b', 25), ride('c', 27)]), 'pl-PL');
    expect(model.latest?.record).toBe('+2,0 km/h');
  });

  it('lists rides newest first with calm gaps for missing figures', () => {
    const model = buildMatchedRidesModel(group([
      ride('a', 22, { movingTimeSec: 3725, averagePowerW: 210, averageHeartrate: 150, relativeEffort: 92 }),
      ride('b', null),
    ]), 'pl-PL');
    expect(model.rows.map((row) => row.id)).toEqual(['b', 'a']);
    expect(model.rows[0]).toMatchObject({ to: '/activities/b', time: '—', power: null, hr: null, effort: null, speed: null, match: '95' });
    expect(model.rows[1]).toMatchObject({ time: '1:02:05', power: '210 W', hr: '150 bpm', effort: '92', speed: '22,0' });
    expect(model.latest?.changes[0]?.change).toBe('—');
    expect(model.chart.domain).toEqual([21.5, 22.5]);
  });

  it('handles a group without rides', () => {
    expect(buildMatchedRidesModel(group([]), 'pl-PL')).toMatchObject({ latest: null, rows: [], chart: { domain: ['auto', 'auto'] } });
  });
});
