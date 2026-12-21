import { describe, expect, it } from 'vitest';

import {
  baseUpdate, buildCompareModel, partialCoverageValues, powerPeaks, powerRows, powerSourceValues, rangeLabel, rangeUpdate, readPeriods, swapUpdate, type CompareModelInput,
} from '../analysisModel';
import { analysisPageMessages } from '../messages';

import type { LoadAnalytics, PeriodComparison, PowerAnalytics } from '../types';

const TODAY = '2026-11-11';
const t = analysisPageMessages.t;
const plain = (value: string | null | undefined) => value?.replace(/\s/g, ' ');

const comparison: PeriodComparison = {
  availability: 'AVAILABLE',
  period1: { from: '2026-08-20', to: '2026-11-11', activityCount: 47, totalDistanceM: 1_412_000, totalTimeSec: 76 * 3600, totalElevationM: 12_840 },
  period2: { from: '2026-05-28', to: '2026-08-19', activityCount: 41, totalDistanceM: 1_284_000, totalTimeSec: 67 * 3600, totalElevationM: 11_200 },
};
const load = (from: string, ctl: number[], atl: number[]): LoadAnalytics => ({
  from, to: from, availability: 'AVAILABLE',
  points: ctl.map((value, i) => ({ date: `${from}-${i}`, ctl: value, atl: atl[i] ?? null, tsb: null, ctlDelta: null, atlDelta: null, tsbDelta: null })),
});
const power = (efforts: Record<number, number>): PowerAnalytics => ({ from: '', to: '', availability: 'AVAILABLE', curve: { efforts } });
const periods = readPeriods(new URLSearchParams(), TODAY);
const input: CompareModelInput = {
  comparison, periods, t, locale: 'pl-PL',
  loadA: load('a', [66, 68], [70, 72]),
  loadB: load('b', [72, 74, 73], [77, 79, 78]),
  powerA: power({ 5: 1176, 30: 699, 60: 543, 300: 388, 1200: 258, 3600: 218 }),
  powerB: power({ 5: 1270, 30: 748, 60: 582, 300: 408, 1200: 273, 3600: 229 }),
};

describe('periods in the URL', () => {
  it('defaults to the last 12 weeks against the 12 weeks before', () => {
    expect(periods).toEqual({ b: { from: '2026-08-20', to: TODAY }, a: { from: '2026-05-28', to: '2026-08-19' }, preset: '84', base: 'previous' });
    expect(rangeLabel(periods.a, 'pl-PL')).toBe('28.05.2026 – 19.08.2026');
  });

  it('recognises presets, keeps a custom range and a custom base period', () => {
    expect(readPeriods(new URLSearchParams('from=2026-10-15&to=2026-11-11'), TODAY).preset).toBe('28');
    expect(readPeriods(new URLSearchParams('from=2026-10-05&to=2026-11-11'), TODAY).preset).toBe('custom');
    expect(readPeriods(new URLSearchParams('from=2026-10-15&to=2026-11-11&range=custom'), TODAY).preset).toBe('custom');
    const custom = readPeriods(new URLSearchParams('base=custom&aFrom=2025-08-20&aTo=2025-11-11'), TODAY);
    expect(custom).toMatchObject({ base: 'custom', a: { from: '2025-08-20', to: '2025-11-11' } });
  });

  it('turns control changes into URL updates', () => {
    expect(rangeUpdate('42', TODAY)).toEqual({ from: '2026-10-01', to: TODAY, range: '' });
    expect(rangeUpdate('custom', TODAY)).toEqual({ range: 'custom' });
    expect(baseUpdate('custom', periods)).toEqual({ base: 'custom', aFrom: '2026-05-28', aTo: '2026-08-19' });
    expect(baseUpdate('previous', periods)).toEqual({ base: '', aFrom: '', aTo: '' });
    expect(swapUpdate(periods)).toEqual({ from: '2026-05-28', to: '2026-08-19', range: 'custom', base: 'custom', aFrom: '2026-08-20', aTo: TODAY });
  });
});

describe('buildCompareModel', () => {
  const model = buildCompareModel(input);

  it('lists the key differences A → B with signed change', () => {
    expect(model.differences.map((row) => [row.key, plain(row.a), plain(row.b), plain(row.change?.label), row.change?.tone])).toEqual([
      ['ctl', '67', '73', '+6 (+9%)', 'success'],
      ['atl', '71', '78', '+7 (+10%)', 'success'],
      ['time', '67 h', '76 h', '+9 h (+13%)', 'success'],
      ['distance', '1284 km', '1412 km', '+128 km (+10%)', 'success'],
      ['elevation', '11 200 m', '12 840 m', '+1640 m (+15%)', 'success'],
      ['activities', '41', '47', '+6 (+15%)', 'success'],
    ]);
  });

  it('aligns both periods by day with week ticks', () => {
    expect(model.load?.points).toEqual([
      { day: 0, ctlA: 66, atlA: 70, ctlB: 72, atlB: 77 },
      { day: 1, ctlA: 68, atlA: 72, ctlB: 74, atlB: 79 },
      { day: 2, ctlA: null, atlA: null, ctlB: 73, atlB: 78 },
    ]);
    expect(model.load?.ticks).toEqual([{ value: 2, label: 'Tydz. 1' }]);
  });

  it('compares key durations, highlights 20 min and calls it out', () => {
    expect(model.durations.map((row) => [row.label, plain(row.a), plain(row.b), plain(row.change?.label), row.highlight])).toEqual([
      ['5 s', '1176 W', '1270 W', '+94 W (+8%)', false],
      ['30 s', '699 W', '748 W', '+49 W (+7%)', false],
      ['1 min', '543 W', '582 W', '+39 W (+7%)', false],
      ['5 min', '388 W', '408 W', '+20 W (+5%)', false],
      ['20 min', '258 W', '273 W', '+15 W (+6%)', true],
      ['1 h 00 min', '218 W', '229 W', '+11 W (+5%)', false],
    ]);
    expect(model.power?.callout).toEqual({ a: '258', b: '273', change: { label: '+15 W (+6%)', tone: 'success' } });
    expect(model.power?.legendA).toBe('Okres A (maj – sie)');
    expect(model.power?.ticks.map((tick) => tick.label)).toEqual(['5s', '15s', '30s', '1m', '2m', '5m', '10m', '20m', '30m', '1h00']);
  });

  it('draws plain-language takeaways from the data that exists', () => {
    expect(model.conclusions.map((item) => [item.key, item.tone])).toEqual([['ctl', 'success'], ['volume', 'success'], ['power', 'success']]);
    expect(model.conclusions[0]!.text).toBe('Kondycja (CTL) rośnie: 72 → 73 w okresie B.');
    expect(model.conclusions[2]!.text).toContain('6 z 6');
  });

  it('compares per-week figures when the periods differ in length', () => {
    // B = 84 days (12 weeks), A = 14 days (2 weeks): 67 h in A is 33,5 h/week, 76 h in B is 6,3 h/week
    const custom = buildCompareModel({ ...input, periods: { ...periods, a: { from: '2026-08-06', to: '2026-08-19' } } });
    const time = custom.differences.find((row) => row.key === 'time')!;
    expect(plain(time.label)).toBe('Czas treningu (na tydzień)');
    expect([plain(time.a), plain(time.b), plain(time.change?.label)]).toEqual(['34 h', '6 h', '-27 h (-81%)']);
    expect(custom.differences.find((row) => row.key === 'ctl')!.label).toBe('Średnie CTL');
    expect(custom.conclusions.find((c) => c.key === 'volume')!.key).toBe('volume');
    expect(model.differences.find((row) => row.key === 'time')!.label).toBe('Czas treningu');
  });

  it('computes the change from exact values and rounds only for display', () => {
    const exact = buildCompareModel({
      ...input,
      comparison: {
        ...comparison,
        period2: { ...comparison.period2, totalTimeSec: 1.4 * 3600 },
        period1: { ...comparison.period1, totalTimeSec: 2.4 * 3600 },
      },
    });
    expect(plain(exact.differences.find((row) => row.key === 'time')?.change?.label)).toBe('+1 h (+71%)');
  });

  it('keeps gaps calm: no baseline, no load, missing efforts', () => {
    const empty = buildCompareModel({
      ...input,
      comparison: { ...comparison, period2: { ...comparison.period2, activityCount: 0, totalDistanceM: 0, totalTimeSec: 0, totalElevationM: 0 } },
      loadA: { ...input.loadA!, availability: 'UNKNOWN' }, loadB: undefined,
      powerA: power({ 5: 900 }), powerB: { ...power({}), availability: 'UNKNOWN' },
    });
    expect(empty.load).toBeNull();
    expect(empty.differences.find((row) => row.key === 'ctl')).toMatchObject({ a: null, b: null, change: null });
    expect(empty.differences.find((row) => row.key === 'time')).toMatchObject({ a: '0 h', change: null });
    expect(empty.durations[0]).toMatchObject({ a: '900 W', b: null, change: null });
    expect(empty.power?.callout).toBeNull();
    expect(empty.conclusions).toEqual([]);
  });

  it('marks a power drop as worse', () => {
    const [row] = powerRows(power({ 5: 1000 }).curve, power({ 5: 950 }).curve);
    expect(row).toMatchObject({ seconds: 5, a: 1000, b: 950 });
    const worse = buildCompareModel({ ...input, powerB: power({ 5: 950 }), powerA: power({ 5: 1000 }) });
    expect(worse.durations[0]!.change).toEqual({ label: '-50 W (-5%)', tone: 'error' });
  });
});

describe('analysis tab summaries', () => {
  it('keeps only the headline power peaks, in order', () => {
    const peaks = powerPeaks(power({ 5: 1176.4, 30: 699, 60: 543, 300: 388, 1200: 258, 3600: 218 }).curve);
    expect(peaks.map((row) => [row.seconds, row.b])).toEqual([[5, 1176], [60, 543], [300, 388], [1200, 258]]);
  });

  it('counts power sources, falling back where the API sent none', () => {
    expect(powerSourceValues({ efforts: {}, measuredActivities: 12, estimatedActivities: 3 }, 'brak')).toEqual({ measured: 12, estimated: 3, unknown: 'brak' });
  });

  it('formats partial-load coverage as percent with fallbacks', () => {
    const labels = { coverageUnknown: '?', temporalUnknown: '??', asOfNone: '-' };
    expect(partialCoverageValues({ coverage: 0.456, temporalCoverage: 0.5, asOf: '2026-11-10' }, labels))
      .toEqual({ coverage: '46%', temporalDays: '50%', asOf: '2026-11-10' });
    expect(partialCoverageValues({}, labels)).toEqual({ coverage: '?', temporalDays: '??', asOf: '-' });
  });
});
