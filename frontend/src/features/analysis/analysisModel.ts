import type { PowerCurve } from '@/types/analytics';
import type { Tone } from '@/ui';
import { formatDate, formatDuration } from '@/utils/formatters';
import { dayParam } from '@/utils/localDate';

import type { analysisPageMessages } from './messages';
import type { LoadAnalytics, PeriodComparison, PowerAnalytics } from './types';

type Translate = ReturnType<typeof analysisPageMessages.useT>;

// ---- periods: B = the selected range (`from`, `to`), A = the base period it is compared with

export interface Range { from: string; to: string }
export const RANGE_PRESETS = ['28', '42', '84'] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number] | 'custom';
/** previous — A is the period of the same length right before B; custom — A from `aFrom`/`aTo`. */
export type BasePreset = 'previous' | 'custom';
export interface Periods { a: Range; b: Range; preset: RangePreset; base: BasePreset }

export function dateOffset(value: string, days: number) {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const days = ({ from, to }: Range) => Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1);
export const presetRange = (preset: Exclude<RangePreset, 'custom'>, today: string): Range => ({ from: dateOffset(today, 1 - Number(preset)), to: today });
function previousRange(b: Range): Range {
  const to = dateOffset(b.from, -1);
  return { from: dateOffset(to, 1 - days(b)), to };
}

/** Reads both periods from the URL; defaults to the last 12 weeks against the 12 weeks before. */
export function readPeriods(params: URLSearchParams, today: string): Periods {
  const to = dayParam(params, 'to') ?? today;
  const b = { from: dayParam(params, 'from') ?? dateOffset(to, -83), to };
  const preset = params.get('range') === 'custom' ? 'custom'
    : RANGE_PRESETS.find((p) => { const r = presetRange(p, today); return r.from === b.from && r.to === b.to; }) ?? 'custom';
  const aFrom = dayParam(params, 'aFrom');
  const aTo = dayParam(params, 'aTo');
  const base = params.get('base') === 'custom' && aFrom && aTo ? 'custom' : 'previous';
  return { a: base === 'custom' ? { from: aFrom!, to: aTo! } : previousRange(b), b, preset, base };
}

/** URL changes (an empty value deletes the key) for the period controls. */
export const rangeUpdate = (preset: RangePreset, today: string): Record<string, string> =>
  (preset === 'custom' ? { range: 'custom' } : { ...presetRange(preset, today), range: '' });
/** Twelve weeks that end with the last ride: after a long break the default range holds nothing. */
export const lastRidesUpdate = (lastRide: string): Record<string, string> =>
  ({ from: dateOffset(lastRide, -83), to: lastRide, range: 'custom' });
export const baseUpdate = (base: BasePreset, { a }: Periods): Record<string, string> =>
  (base === 'custom' ? { base: 'custom', aFrom: a.from, aTo: a.to } : { base: '', aFrom: '', aTo: '' });
export const swapUpdate = ({ a, b }: Periods): Record<string, string> =>
  ({ from: a.from, to: a.to, range: 'custom', base: 'custom', aFrom: b.from, aTo: b.to });

const day = (value: string, locale: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${value}T12:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC', ...options });
/** "28.05.2026 – 19.08.2026". */
export const rangeLabel = ({ from, to }: Range, locale: string) =>
  `${day(from, locale, { day: '2-digit', month: '2-digit', year: 'numeric' })} – ${day(to, locale, { day: '2-digit', month: '2-digit', year: 'numeric' })}`;
/** "maj – sie"; one month once. */
function monthRange({ from, to }: Range, locale: string) {
  const [start, end] = [day(from, locale, { month: 'short' }), day(to, locale, { month: 'short' })];
  return start === end ? start : `${start} – ${end}`;
}

// ---- power

/** Durations compared in the key-durations table; 20 min is the highlighted row and the chart callout. */
export const KEY_DURATIONS = [5, 30, 60, 300, 1200, 3600];
const CALLOUT_SECONDS = 1200;
const CURVE_TICKS = [5, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200];
/** Chart axis: "5s", "20m", "1h00". */
export const durationLabel = (seconds: number) => formatDuration(seconds, 'compact');

export interface PowerRow { seconds: number; label: string; a: number | null; b: number | null }

export function powerRows(a: PowerCurve | undefined, b: PowerCurve | undefined): PowerRow[] {
  const value = (curve: PowerCurve | undefined, seconds: number) => {
    const watts = curve?.efforts?.[seconds];
    return watts == null ? null : Math.round(watts);
  };
  return KEY_DURATIONS.map((seconds) => ({ seconds, label: formatDuration(seconds, 'text'), a: value(a, seconds), b: value(b, seconds) }));
}

// ---- the compare view model

export interface Change { label: string; tone: Tone }
export interface ChartTick { value: number; label: string }
export type DifferenceKey = 'ctl' | 'atl' | 'time' | 'distance' | 'elevation' | 'activities';
export interface DifferenceRow { key: DifferenceKey; label: string; a: string | null; b: string | null; change: Change | null }
export interface DurationRow { seconds: number; label: string; a: string | null; b: string | null; change: Change | null; highlight: boolean }
export interface Conclusion { key: 'ctl' | 'volume' | 'power'; text: string; tone: 'success' | 'info' }

/** Display-ready props of `AnalysisCompareView`; null = no data for that panel. */
export interface AnalysisCompareModel {
  load: { points: Array<{ day: number; ctlA: number | null; atlA: number | null; ctlB: number | null; atlB: number | null }>; ticks: ChartTick[] } | null;
  differences: DifferenceRow[];
  power: {
    points: Array<{ seconds: number; a: number | null; b: number | null }>;
    ticks: ChartTick[];
    legendA: string;
    legendB: string;
    callout: { a: string; b: string; change: Change } | null;
  } | null;
  durations: DurationRow[];
  conclusions: Conclusion[];
}

export interface CompareModelInput {
  comparison: PeriodComparison;
  loadA?: LoadAnalytics | null;
  loadB?: LoadAnalytics | null;
  powerA?: PowerAnalytics | null;
  powerB?: PowerAnalytics | null;
  periods: Periods;
  t: Translate;
  locale: string;
}

const VOLUME_KEYS: DifferenceKey[] = ['time', 'distance', 'elevation', 'activities'];
const usable = <T extends { availability: string }>(data: T | null | undefined) => (data && data.availability !== 'UNKNOWN' ? data : undefined);
const mean = (values: Array<number | null | undefined>) => {
  const known = values.filter((v): v is number => v != null);
  return known.length ? known.reduce((sum, v) => sum + v, 0) / known.length : null;
};

/** Maps the compare, load and power responses of both periods onto the compare view. */
export function buildCompareModel({ comparison, loadA, loadB, powerA, powerB, periods, t, locale }: CompareModelInput): AnalysisCompareModel {
  const integer = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const signed = new Intl.NumberFormat(locale, { maximumFractionDigits: 0, signDisplay: 'exceptZero' });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' });
  /** "+9 h (+13%)"; no baseline → null. `worse` is the tone of a drop (volume is not judged, power is). */
  const change = (a: number | null, b: number | null, unit: string, worse: Tone = 'neutral'): Change | null => {
    if (a == null || b == null || a === 0) return null;
    const diff = b - a;
    return { label: `${signed.format(diff)}${unit} (${percent.format(diff / a)})`, tone: diff > 0 ? 'success' : diff < 0 ? worse : 'neutral' };
  };

  // load: both periods day by day from their first day, so the weeks line up
  const pointsA = usable(loadA)?.points ?? [];
  const pointsB = usable(loadB)?.points ?? [];
  const length = Math.max(pointsA.length, pointsB.length);
  const hasLoad = [...pointsA, ...pointsB].some((p) => p.ctl != null);
  const load = hasLoad ? {
    points: Array.from({ length }, (_, i) => ({
      day: i, ctlA: pointsA[i]?.ctl ?? null, atlA: pointsA[i]?.atl ?? null, ctlB: pointsB[i]?.ctl ?? null, atlB: pointsB[i]?.atl ?? null,
    })),
    ticks: Array.from({ length: Math.ceil(length / 7) }, (_, k) => ({ value: Math.min(k * 7 + 3, length - 1), label: t('week', { n: k + 1 }) })),
  } : null;

  const { period1: selected, period2: base } = comparison;
  // different lengths: totals are not comparable, so volume figures become per-week
  const sameLength = days(periods.a) === days(periods.b);
  const weekly = (total: number, range: Range) => (sameLength ? total : (total / days(range)) * 7);
  const [wa, wb] = [(v: number) => weekly(v, periods.a), (v: number) => weekly(v, periods.b)];
  // raw values: the change and its percent come from them, rounding is for display only (1.4 h → 2.4 h is +71 %, not +100 %)
  const figures: Array<{ key: DifferenceKey; label: string; a: number | null; b: number | null; unit: string }> = [
    { key: 'ctl', label: t('metricCtl'), a: mean(pointsA.map((p) => p.ctl)), b: mean(pointsB.map((p) => p.ctl)), unit: '' },
    { key: 'atl', label: t('metricAtl'), a: mean(pointsA.map((p) => p.atl)), b: mean(pointsB.map((p) => p.atl)), unit: '' },
    { key: 'time', label: t('metricTime'), a: wa(base.totalTimeSec / 3600), b: wb(selected.totalTimeSec / 3600), unit: ' h' },
    { key: 'distance', label: t('metricDistance'), a: wa(base.totalDistanceM / 1000), b: wb(selected.totalDistanceM / 1000), unit: ' km' },
    { key: 'elevation', label: t('metricElevation'), a: wa(base.totalElevationM), b: wb(selected.totalElevationM), unit: ' m' },
    { key: 'activities', label: t('metricActivities'), a: wa(base.activityCount), b: wb(selected.activityCount), unit: '' },
  ];
  const differences = figures.map(({ key, label, a, b, unit }) => ({
    key, label: !sameLength && VOLUME_KEYS.includes(key) ? t('perWeek', { label }) : label,
    a: a == null ? null : `${integer.format(a)}${unit}`,
    b: b == null ? null : `${integer.format(b)}${unit}`,
    change: change(a, b, unit),
  }));

  // power: verified curves of both periods
  const curveA = usable(powerA)?.curve;
  const curveB = usable(powerB)?.curve;
  const rows = powerRows(curveA, curveB);
  const watts = (v: number | null) => (v == null ? null : `${integer.format(v)} W`);
  const durations = rows.map((row) => ({
    seconds: row.seconds, label: row.label, a: watts(row.a), b: watts(row.b), change: change(row.a, row.b, ' W', 'error'), highlight: row.seconds === CALLOUT_SECONDS,
  }));
  const seconds = [...new Set([...Object.keys(curveA?.efforts ?? {}), ...Object.keys(curveB?.efforts ?? {})].map(Number))].sort((x, y) => x - y);
  const at = (curve: PowerCurve | undefined, s: number) => (curve?.efforts?.[s] == null ? null : Math.round(curve.efforts[s]));
  const callout = rows.find((row) => row.seconds === CALLOUT_SECONDS);
  const power = seconds.length ? {
    points: seconds.map((s) => ({ seconds: s, a: at(curveA, s), b: at(curveB, s) })),
    ticks: CURVE_TICKS.filter((s) => s >= seconds[0]! && s <= seconds[seconds.length - 1]!).map((s) => ({ value: s, label: durationLabel(s) })),
    legendA: t('powerLegendA', { months: monthRange(periods.a, locale) }),
    legendB: t('powerLegendB', { months: monthRange(periods.b, locale) }),
    callout: callout?.a != null && callout.b != null
      ? { a: integer.format(callout.a), b: integer.format(callout.b), change: change(callout.a, callout.b, ' W', 'error')! }
      : null,
  } : null;

  return { load, differences, power, durations, conclusions: conclusions(pointsB.map((p) => p.ctl), wa(base.totalTimeSec), wb(selected.totalTimeSec), rows, t, percent) };
}

/** Plain-language takeaways; each one only when its data exists. */
function conclusions(ctlB: Array<number | null>, timeA: number, timeB: number, power: PowerRow[], t: Translate, percent: Intl.NumberFormat): Conclusion[] {
  const out: Conclusion[] = [];
  const ctl = ctlB.filter((value): value is number => value != null);
  if (ctl.length > 1) {
    const from = Math.round(ctl[0]!);
    const to = Math.round(ctl[ctl.length - 1]!);
    const key = to - from >= 1 ? 'conclusionCtlUp' : to - from <= -1 ? 'conclusionCtlDown' : 'conclusionCtlFlat';
    out.push({ key: 'ctl', text: t(key, { from, to }), tone: key === 'conclusionCtlUp' ? 'success' : 'info' });
  }
  if (timeA > 0) {
    const ratio = (timeB - timeA) / timeA;
    const key = ratio >= 0.05 ? 'conclusionVolumeUp' : ratio <= -0.05 ? 'conclusionVolumeDown' : 'conclusionVolumeFlat';
    out.push({
      key: 'volume', tone: key === 'conclusionVolumeUp' ? 'success' : 'info',
      text: t(key, { change: percent.format(ratio), from: `${Math.round(timeA / 3600)} h`, to: `${Math.round(timeB / 3600)} h` }),
    });
  }
  const both = power.filter((row): row is PowerRow & { a: number; b: number } => row.a != null && row.b != null);
  if (both.length > 0) {
    const better = both.filter((row) => row.b > row.a).length;
    const worse = both.filter((row) => row.b < row.a).length;
    const largest = both.reduce((top, row) => (Math.abs(row.b - row.a) > Math.abs(top.b - top.a) ? row : top));
    const key = better > worse ? 'conclusionPowerUp' : worse > better ? 'conclusionPowerDown' : 'conclusionPowerFlat';
    const diff = largest.b - largest.a;
    out.push({
      key: 'power', tone: key === 'conclusionPowerUp' ? 'success' : 'info',
      text: t(key, { better, worse, total: both.length, duration: largest.label, change: `${diff > 0 ? '+' : ''}${diff} W` }),
    });
  }
  return out;
}

// ---- summaries of the load / power tabs

/** Durations (s) of the headline peaks above the power curve. */
export const POWER_PEAKS = [5, 60, 300, 1200];

export function powerPeaks(curve: PowerCurve): PowerRow[] {
  return powerRows(undefined, curve).filter((row) => POWER_PEAKS.includes(row.seconds));
}

/** Activity counts per power source for the curve's footnote; missing counts show `noInfo`. */
export function powerSourceValues(curve: PowerCurve, noInfo: string) {
  return { measured: curve.measuredActivities ?? noInfo, estimated: curve.estimatedActivities ?? noInfo, unknown: curve.unknownSourceActivities ?? noInfo };
}

/** Coverage figures of a partial load analysis as percent text; missing values show the given labels. */
export function partialCoverageValues(
  load: { coverage?: number | null; temporalCoverage?: number | null; asOf?: string | null },
  labels: { coverageUnknown: string; temporalUnknown: string; asOfNone: string },
) {
  const percent = (value: number | null | undefined, fallback: string) => (value == null ? fallback : `${Math.round(value * 100)}%`);
  return { coverage: percent(load.coverage, labels.coverageUnknown), temporalDays: percent(load.temporalCoverage, labels.temporalUnknown), asOf: load.asOf ? formatDate(load.asOf) : labels.asOfNone };
}
