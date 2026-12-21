import { describe, expect, it } from 'vitest';

import type { ActivitySummary } from '@/types/activity';

import { dateBoundary, groupRowsByDay, presetRange, rangePreset, toHistoryRows } from '../historyModel';


const ride: ActivitySummary = {
  id: 'a1', externalId: 'x', sportType: 'Ride', name: 'Poranna jazda', startedAt: '2026-11-10T09:49:00Z', movingTimeSec: 5832,
  distanceM: 34_400, elevationGainM: 480.4, avgHeartrate: 132.6, avgPowerW: 150.2, avgSpeedMs: 6, calories: null,
  summaryPolyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@', primaryBenefit: 'TEMPO', trainingScore: 77.6, segmentCount: 2, newRecordCount: 1,
};

describe('toHistoryRows', () => {
  it('formats a ride for the table', () => {
    const [row] = toHistoryRows([ride], 'pl-PL', 'Trenażer');
    expect(row).toMatchObject({
      to: '/activities/a1', name: 'Poranna jazda', virtual: false, distance: '34,4 km', time: '1:37:12', power: '150 W', hr: '133 bpm',
      elevation: '480 m', score: '78', type: { label: 'Tempo', tone: 'primary' }, segments: 2, records: 1,
    });
    expect(row?.meta).toMatch(/^10\.11\.2026, \d{2}:49$/);
    expect(row?.route?.path).toMatch(/^M /);
  });

  it('marks trainer rides, missing sensors and rides without GPS calmly', () => {
    const [row] = toHistoryRows([{ ...ride, sportType: 'VirtualRide', avgPowerW: null, avgHeartrate: null, elevationGainM: null,
      summaryPolyline: null, primaryBenefit: 'ENDURANCE', trainingScore: null, segmentCount: undefined }], 'pl-PL', 'Trenażer');
    expect(row).toMatchObject({ virtual: true, power: '—', hr: '—', elevation: '—', score: null, route: null, segments: 0, type: { tone: 'info' } });
    expect(row?.meta).toMatch(/•  Trenażer$/);
  });

  it('marks a trainer ride Strava files as a plain ride', () => {
    const [row] = toHistoryRows([{ ...ride, sportType: 'cycling', indoor: true }], 'pl-PL', 'Trenażer');
    expect(row?.virtual).toBe(true);
  });
});

describe('date range presets', () => {
  it('round-trips the presets and falls back to custom', () => {
    expect(presetRange('30', '2026-11-11')).toEqual({ from: '2026-10-13', to: '2026-11-11' });
    expect(presetRange('year', '2026-11-11')).toEqual({ from: '2026-01-01', to: '2026-11-11' });
    for (const preset of ['all', '30', '42', 'year'] as const) {
      const range = presetRange(preset, '2026-11-11');
      expect(rangePreset(range.from, range.to, '2026-11-11')).toBe(preset);
    }
    expect(rangePreset('2026-10-05', '2026-11-11', '2026-11-11')).toBe('custom');
  });
});

describe('calendar grouping and date boundaries', () => {
  it('groups rows under their start day, keeping the order', () => {
    const items = [ride, { ...ride, id: 'a2' }, { ...ride, id: 'a3', startedAt: '2026-11-08T07:00:00Z' }];
    const groups = groupRowsByDay(items, toHistoryRows(items, 'pl-PL', 'Trenażer'), 'pl-PL');
    expect(groups.map((g) => [g.date, g.rows.map((r) => r.id)])).toEqual([['2026-11-10', ['a1', 'a2']], ['2026-11-08', ['a3']]]);
    expect(groups[0]?.label).toMatch(/10 listopada/);
  });

  it('puts a ride started just after midnight under its local day', () => {
    const items = [{ ...ride, startedAt: '2026-06-15T22:30:00Z' }];
    expect(groupRowsByDay(items, toHistoryRows(items, 'pl-PL', 'Trenażer'), 'pl-PL')[0]?.date).toBe('2026-06-16');
  });

  it('turns a URL date into an API boundary', () => {
    expect(dateBoundary('2026-11-10')).toBe('2026-11-10T00:00:00Z');
    expect(dateBoundary('2026-11-10', true)).toBe('2026-11-10T23:59:59Z');
    expect(dateBoundary('')).toBeUndefined();
    expect(dateBoundary(null)).toBeUndefined();
  });
});
