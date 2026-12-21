import { describe, expect, it } from 'vitest';

import type { MatchedRideSummary } from '@/types/matchedRides';
import type { ActivitySegments, SegmentEffort } from '@/types/segments';

import { buildActivityDetailModel, buckets, streamStep } from '../activityDetailModel';
import { historyMessages } from '../messages';

import type { ActivityStreams, ActivityV2Detail } from '../types';

const activity: ActivityV2Detail = {
  id: 'now', externalId: '1', source: 'STRAVA', sportType: 'Ride', name: 'Morning Ride', description: 'Równe tempo.',
  startedAt: '2026-09-06T08:49:00Z', movingTimeSec: 5832, distanceM: 34_400, elevationGainM: 480.4, avgHeartrate: 132.6, maxHeartrate: 158,
  deviceWatts: true, avgPowerW: 150.2, avgCadence: 72, maxCadence: 98,
  metrics: [
    { name: 'training_stress_score', numericValue: 63.2 },
    { name: 'intensity_factor', numericValue: 0.72 },
    { name: 'normalized_power', numericValue: 167.4 },
    { name: 'variability_index', numericValue: 1.12 },
    { name: 'time_in_zones', structuredValue: { powerZoneSeconds: { Z1: 3276, Z2: 1636, Z3: 475, Z4: 330, Z5: 55, Z6: 0, Z7: 0 }, hrZoneSeconds: { Z1: 100 } } },
  ],
  trainingEffect: { primaryBenefit: 'TEMPO' } as ActivityV2Detail['trainingEffect'],
};

const streams: ActivityStreams = {
  series: [], originalPoints: 4, returnedPoints: 4, resolution: '1000',
  time: [0, 10, 20, 30], power: [100, 200, 150, 120], heartrate: [120, 158, 140, 130], altitude: [210, 312, 250, 220],
  cadence: [70, 98, 80, 75], velocity: [5, 10, 7.5, 6],
};

const point = (id: string, startedAt: string, speed: number, sec: number, power: number, np: number, intensity: number, hr: number) => ({
  activityId: id, activityName: id, startedAt, averageSpeedKmh: speed, movingTimeSec: sec, averagePowerW: power,
  averageHeartrate: hr, similarityPercent: 98, normalizedPowerW: np, intensityFactor: intensity,
});

const matched: MatchedRideSummary = {
  routeGroupId: 'g1', routeFamilyId: 'f1', rideCount: 4, currentRank: 1, similarityPercent: 97.6, currentSpeedKmh: 21.2,
  changeFromPreviousKmh: 0.6, changeFromAverageKmh: 0.4, changeFromRecordKmh: 0, changeFromPreviousBestKmh: 0.6, newRecord: true,
  directionVariant: 'SAME',
  trend: [
    point('r0', '2026-06-01T08:00:00Z', 20.0, 6200, 140, 155, 0.66, 136),
    point('r1', '2026-07-02T08:00:00Z', 20.4, 6080, 142, 158, 0.68, 135),
    point('r2', '2026-08-24T08:00:00Z', 20.6, 6005, 146, 162, 0.68, 134),
    point('now', '2026-09-06T08:49:00Z', 21.2, 5832, 150, 167, 0.72, 133),
  ],
};

const effort = (id: string, name: string, distanceM: number, elapsed: number, extra: Partial<SegmentEffort>): SegmentEffort => ({
  id, segmentId: Number(id.slice(1)), segmentName: name, activityId: 'now', startedAt: activity.startedAt, sequence: Number(id.slice(1)),
  distanceM, elapsedTimeSec: elapsed, personalRank: 2, recordAtTime: false, ...extra,
});

const segments: ActivitySegments = {
  activityId: 'now', availability: 'AVAILABLE', backfillStatus: 'DONE', personalBestConfirmed: true,
  efforts: [
    effort('e1', 'Zielonki – zjazd', 3400, 302, { differenceToBestSec: 0 }),
    effort('e2', 'Wola – Januszowice', 2600, 468, { recordAtTime: true, previousBestElapsedTimeSec: 480, averagePowerW: 260, deviceWatts: true, personalRank: 1 }),
    effort('e3', 'Długi podjazd', 5200, 1265, { differenceToBestSec: 75, personalRank: 4 }),
    effort('e4', 'Dłubnia – podjazd', 1900, 381, { recordAtTime: true, previousBestElapsedTimeSec: 399, averagePowerW: 273, personalRank: 1 }),
  ],
};

const base = { t: historyMessages.t, locale: 'pl-PL' };

describe('buildActivityDetailModel', () => {
  it('calls a trainer ride Strava filed as a plain ride a trainer ride', () => {
    const model = buildActivityDetailModel({ ...base, activity: { ...activity, indoor: true } });
    expect(model.virtual).toBe(true);
  });

  it('formats the header, the key numbers and the summary', () => {
    const model = buildActivityDetailModel({ ...base, activity });

    expect(model.title).toBe('Morning Ride');
    expect(model.subtitle).toMatch(/^6\.09\.2026, \d{2}:49 · Kolarstwo$/);
    expect(model.keyNumbers.map((k) => [k.label, k.value])).toEqual([
      ['Dystans', '34,4 km'], ['Czas jazdy', '1:37:12'], ['Moc śr.', '150 W'], ['Tętno śr.', '133 bpm'], ['Przewyższenie', '480 m'], ['Kadencja śr.', '72 rpm'],
    ]);
    expect(model.keyNumbers.find((k) => k.key === 'power')?.primary).toBe(true);
    expect(model.summary).toMatchObject({ type: { label: 'Tempo', tone: 'primary' }, description: 'Równe tempo.' });
    expect(model.summary.figures.map((f) => [f.label, f.value])).toEqual([['TSS', '63'], ['IF', '0,72'], ['NP', '167 W'], ['VI', '1,12']]);
    // localized metric names, never the database keys
    expect(model.metrics.map((m) => [m.label, m.value])).toEqual([
      ['Obciążenie treningowe', '63 pkt'], ['Współczynnik intensywności', '0,72'], ['Moc znormalizowana', '167 W'], ['Zmienność mocy', '1,12'],
    ]);
  });

  it('reads power zones from time_in_zones and falls back to heart-rate zones', () => {
    const model = buildActivityDetailModel({ ...base, activity });
    expect(model.zones?.kind).toBe('power');
    expect(model.zones?.zones.map((z) => [z.zone, Math.round(z.fraction * 100), z.time])).toEqual([
      ['Z1', 57, '54:36'], ['Z2', 28, '27:16'], ['Z3', 8, '7:55'], ['Z4', 6, '5:30'], ['Z5', 1, '0:55'],
    ]);
    const sprint = buildActivityDetailModel({ ...base, activity: { ...activity, metrics: [{ name: 'time_in_zones', structuredValue: { powerZoneSeconds: { Z1: 60, Z2: 0, Z3: 0, Z4: 0, Z5: 0, Z6: 0, Z7: 12 } } }] } });
    expect(sprint.zones?.zones.map((z) => z.zone)).toEqual(['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z7']);
    const hrOnly = buildActivityDetailModel({ ...base, activity: { ...activity, metrics: [{ name: 'time_in_zones', structuredValue: { powerZoneSeconds: null, hrZoneSeconds: { Z1: 3600, Z2: 1800 } } }] } });
    expect(hrOnly.zones).toMatchObject({ kind: 'hr', zones: [{ zone: 'Z1', time: '1:00:00' }, { zone: 'Z2', time: '30:00' }] });
    expect(buildActivityDetailModel({ ...base, activity: { ...activity, metrics: [] } }).zones).toBeNull();
  });

  it('builds the stat panels and the streams, calmly without data', () => {
    const model = buildActivityDetailModel({ ...base, activity, streams });
    expect(model.stats.heart).toMatchObject({ value: '133', hint: '158 bpm max' });
    expect(model.stats.elevation).toMatchObject({ value: '480', hint: '312 m max' });
    expect(model.stats.cadence).toMatchObject({ value: '72', hint: '98 rpm max' });
    expect(model.stats.heart.trend).toEqual([120, 158, 140, 130]);
    expect(model.stream?.speed).toEqual([18, 36, 27, 21.6]);

    const bare = buildActivityDetailModel({ ...base, activity: { ...activity, avgHeartrate: null, maxHeartrate: null, avgPowerW: null, deviceWatts: false } });
    expect(bare.stats.heart).toEqual({ value: null, hint: null, trend: [] });
    expect(bare.stream).toBeNull();
    expect(bare.keyNumbers.find((k) => k.key === 'power')).toMatchObject({ label: 'Moc śr. (estymacja)', value: null });
  });

  it('compares rides of the route against the previous one and shows the efficiency change', () => {
    const model = buildActivityDetailModel({ ...base, activity, matched });
    expect(model.compare?.rows.map((r) => [r.date, r.current, r.time, r.power, r.np, r.hr, r.result?.label ?? null, r.result?.tone ?? null])).toEqual([
      ['6.09.2026', true, '1:37:12', '150 W', '167 W', '133 bpm', '+2,9 %', 'success'],
      ['24.08.2026', false, '1:40:05', '146 W', '162 W', '134 bpm', null, null],
      ['2.07.2026', false, '1:41:20', '142 W', '158 W', '135 bpm', '-1,0 %', 'error'],
    ]);
    expect(model.compare?.all).toHaveLength(4);
    expect(model.compare).toMatchObject({ groupId: 'g1', total: 4, rank: 1, similarity: '98', reverse: false, newRecord: true });
    expect(model.compare?.speed.map((s) => [s.value, s.tone])).toEqual([['21,2 km/h', undefined], ['+0,6 km/h', 'success'], ['+0,4 km/h', 'success'], ['0,0 km/h', 'neutral']]);
    expect(model.efficiency.map((f) => [f.value, f.delta?.label, f.delta?.tone])).toEqual([['0,72', '+0,04 vs poprzednio', 'success'], ['167', '+5 W', 'success']]);

    expect(buildActivityDetailModel({ ...base, activity, matched: { ...matched, rideCount: 1, trend: matched.trend.slice(3) } }).compare).toBeNull();
    expect(buildActivityDetailModel({ ...base, activity, matched: { ...matched, trend: undefined } as unknown as MatchedRideSummary }).compare).toBeNull();
    expect(buildActivityDetailModel({ ...base, activity, matched: [] as unknown as MatchedRideSummary }).compare).toBeNull();
  });

  it('puts records first in the top segments and formats the result against the best', () => {
    const model = buildActivityDetailModel({ ...base, activity, segments });
    expect(model.segments.total).toBe(4);
    expect(model.segments.rows.map((r) => [r.name, r.time, r.power, r.record, r.result?.label ?? null, r.result?.tone ?? null])).toEqual([
      ['Wola – Januszowice (2,6 km)', '7:48', '260 W', true, '-0:12', 'success'],
      ['Dłubnia – podjazd (1,9 km)', '6:21', null, true, '-0:18', 'success'],
      ['Zielonki – zjazd (3,4 km)', '5:02', null, false, '=', 'neutral'],
    ]);
  });
});

describe('buckets', () => {
  it('averages a stream into at most n points', () => {
    expect(buckets([1, 3, 5, 7, 9, 11], 3)).toEqual([2, 6, 10]);
    expect(buckets([1, null, 3], 10)).toEqual([1, 3]);
  });
});

describe('streamStep', () => {
  it('matches the backend: one sample in ceil(original / resolution), 1 at full resolution', () => {
    expect(streamStep({ originalPoints: 7200, resolution: '1000' })).toBe(8);
    expect(streamStep({ originalPoints: 900, resolution: '1000' })).toBe(1);
    expect(streamStep({ originalPoints: 7200, resolution: 'full' })).toBe(1);
    expect(streamStep(undefined)).toBe(1);
  });

  it('does not label unknown or estimated power as measured, nor show estimated segment power', () => {
    const unknown = buildActivityDetailModel({ ...base, activity: { ...activity, deviceWatts: null } });
    expect(unknown.keyNumbers.find((k) => k.key === 'power')?.label).toBe('Moc śr. (estymacja)');
    const model = buildActivityDetailModel({ ...base, activity, segments });
    expect(model.segments.rows.find((r) => r.name.startsWith('Dłubnia'))?.power).toBeNull();
  });

  it('formats the start in Europe/Warsaw', () => {
    const model = buildActivityDetailModel({ ...base, activity: { ...activity, startedAt: '2026-06-30T22:30:00Z' } });
    expect(model.subtitle).toContain('1.07.2026, 00:30');
  });
});
