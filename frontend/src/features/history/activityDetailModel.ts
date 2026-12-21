import type { MatchedRidePoint, MatchedRideSummary } from '@/types/matchedRides';
import type { ActivitySegments, SegmentEffort } from '@/types/segments';
import type { PowerZone, Tone, ZoneShare } from '@/ui';
import { formatActivityMetric, getActivityMetricMetadata } from '@/utils/activityMetricMetadata';
import { formatDuration } from '@/utils/formatters';
import { CATEGORY_LABELS } from '@/utils/workoutCategory';

import type { historyMessages } from './messages';
import type { ActivityStreams, ActivityV2Detail } from './types';

type T = ReturnType<typeof historyMessages.useT>;

export interface DetailInput {
  activity: ActivityV2Detail;
  streams?: ActivityStreams | null;
  matched?: MatchedRideSummary | null;
  segments?: ActivitySegments | null;
  t: T;
  locale: string;
}

export interface DetailDelta { label: string; tone: Tone }
export interface DetailFigure { key: string; label: string; value: string | null; unit?: string; delta?: DetailDelta }
export interface DetailStat { value: string | null; hint: string | null; trend: number[] }

export interface CompareRow {
  id: string;
  to: string;
  current: boolean;
  date: string;
  time: string;
  power: string | null;
  np: string | null;
  hr: string | null;
  /** Speed against the previous ride of the route; null on that baseline ride. */
  result: DetailDelta | null;
}

export interface SegmentRow {
  id: string;
  to: string;
  name: string;
  time: string;
  power: string | null;
  record: boolean;
  /** Time against the previous best (record) or the best (otherwise); null when unknown. */
  result: DetailDelta | null;
}

/** Display-ready ride detail (`ActivityDetailView` adds icons and layout). */
export interface ActivityDetailModel {
  title: string;
  /** "6.09.2026, 10:49 · Kolarstwo". */
  subtitle: string;
  /** Trainer ride (the header shows the trainer icon). */
  virtual: boolean;
  keyNumbers: Array<{ key: string; label: string; value: string | null; primary?: boolean }>;
  summary: { type: DetailDelta | null; description: string | null; figures: DetailFigure[] };
  zones: { kind: 'power' | 'hr'; zones: ZoneShare[] } | null;
  /** IF and NP with the change against the previous ride of the route. */
  efficiency: DetailFigure[];
  stats: Record<'heart' | 'elevation' | 'cadence', DetailStat>;
  /** Streams for the charts; speed in km/h. Null without a time stream. */
  stream: { time: number[]; power: Array<number | null>; hr: Array<number | null>; altitude: Array<number | null>; cadence: Array<number | null>; speed: Array<number | null> } | null;
  compare: {
    groupId: string;
    total: number;
    rank: number;
    similarity: string;
    reverse: boolean;
    newRecord: boolean;
    /** The current ride and its neighbours (three rows), newest first. */
    rows: CompareRow[];
    all: CompareRow[];
    /** Current speed, then its change against the previous ride, the route average and the record. */
    speed: Array<{ key: string; value: string | null; tone?: Tone }>;
    trend: number[];
  } | null;
  segments: { rows: SegmentRow[]; total: number };
  /** Every computed numeric metric (analysis tab). */
  metrics: Array<{ key: string; label: string; description: string; value: string }>;
}

const BENEFIT_TONE: Record<string, Tone> = { RECOVERY: 'info', ENDURANCE: 'info' };
const ZONES: PowerZone[] = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6', 'Z7'];
const TOP_SEGMENTS = 3;
const TREND_POINTS = 24;

/** 1:37:12, 54:36, 0:55. */
const clock = (seconds: number) => formatDuration(seconds, 'clock');
const tone = (value: number): Tone => (value > 0 ? 'success' : value < 0 ? 'error' : 'neutral');

/** Averages a stream into at most `n` points (sparklines); nulls are skipped. */
export function buckets(values: Array<number | null | undefined>, n: number): number[] {
  const clean = values.filter((v): v is number => v != null);
  if (clean.length <= n) return clean;
  const size = clean.length / n;
  return Array.from({ length: n }, (_, i) => {
    const part = clean.slice(Math.floor(i * size), Math.floor((i + 1) * size));
    return part.reduce((sum, v) => sum + v, 0) / part.length;
  });
}

/** One athlete day = Europe/Warsaw (DECISIONS). */
const TIME_ZONE = 'Europe/Warsaw';

export function buildActivityDetailModel({ activity: a, streams, matched, segments, t, locale }: DetailInput): ActivityDetailModel {
  const num = (value: number, digits = 0, signed = false) => new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay: signed ? 'exceptZero' : 'auto',
  }).format(value);
  const opt = (value: number | null | undefined, unit = '', digits = 0) => (value == null ? null : `${num(value, digits)}${unit}`);
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, { timeZone: TIME_ZONE, day: 'numeric', month: '2-digit', year: 'numeric' });
  const metric = (name: string) => a.metrics.find((m) => m.name === name)?.numericValue ?? null;
  const max = (values?: Array<number | null> | null) => (values?.some((v) => v != null) ? Math.max(...values.filter((v): v is number => v != null)) : null);

  const started = new Date(a.startedAt);
  const virtual = !!a.indoor || a.sportType.toLowerCase().includes('virtual');
  const when = `${date(a.startedAt)}, ${started.toLocaleTimeString(locale, { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' })}`;
  const benefit = a.trainingEffect?.primaryBenefit;
  const if_ = metric('intensity_factor');
  const np = metric('normalized_power');

  // time in zones: power when there is an FTP, else heart rate
  const tiz = a.metrics.find((m) => m.name === 'time_in_zones')?.structuredValue as Record<string, Record<string, number> | null> | undefined;
  const zoneKind = tiz?.powerZoneSeconds ? 'power' : tiz?.hrZoneSeconds ? 'hr' : null;
  const zoneSeconds = zoneKind ? tiz![zoneKind === 'power' ? 'powerZoneSeconds' : 'hrZoneSeconds']! : {};
  const zoneTotal = Object.values(zoneSeconds).reduce((sum, s) => sum + s, 0);

  // matched rides: chronological; the baseline is the ride before this one (or this one when it is the first)
  // a partial or malformed response (no trend array) must not break the page
  const rides = matched && Array.isArray(matched.trend) && matched.rideCount >= 2 ? matched.trend : [];
  const index = rides.findIndex((r) => r.activityId === a.id);
  const previous = index > 0 ? rides[index - 1] : undefined;
  const baseline = previous ?? rides[index];
  const row = (r: MatchedRidePoint): CompareRow => {
    const ratio = baseline?.averageSpeedKmh && r.averageSpeedKmh != null && r !== baseline ? (r.averageSpeedKmh / baseline.averageSpeedKmh - 1) * 100 : null;
    return {
      id: r.activityId, to: `/activities/${r.activityId}`, current: r.activityId === a.id, date: date(r.startedAt),
      time: r.movingTimeSec != null ? clock(r.movingTimeSec) : '—', power: opt(r.averagePowerW, ' W'), np: opt(r.normalizedPowerW, ' W'),
      hr: opt(r.averageHeartrate, ' bpm'), result: ratio == null ? null : { label: `${num(ratio, 1, true)} %`, tone: tone(Number(ratio.toFixed(1))) },
    };
  };
  const start = Math.max(0, Math.min(index - 2, rides.length - 3));
  const speedDelta = (key: string, value?: number | null) => ({ key, value: value == null ? null : `${num(value, 1, true)} km/h`, tone: value == null ? undefined : tone(Number(value.toFixed(1))) });
  const change = (now: number | null, before: number | null | undefined, digits: number, label: (v: string) => string): DetailDelta | undefined => {
    if (now == null || before == null) return undefined;
    const diff = Number((now - before).toFixed(digits));
    return { label: label(num(diff, digits, true)), tone: tone(diff) };
  };

  const efforts = [...(segments?.efforts ?? [])].sort((x, y) => Number(y.recordAtTime) - Number(x.recordAtTime)
    || (x.personalRank || Infinity) - (y.personalRank || Infinity) || x.sequence - y.sequence);
  const segmentResult = (e: SegmentEffort): DetailDelta | null => {
    const diff = e.recordAtTime && e.previousBestElapsedTimeSec != null && e.elapsedTimeSec != null
      ? e.elapsedTimeSec - e.previousBestElapsedTimeSec : e.differenceToBestSec;
    if (diff == null) return null;
    if (diff === 0) return { label: '=', tone: 'neutral' };
    return { label: `${diff < 0 ? '-' : '+'}${clock(Math.abs(diff))}`, tone: diff < 0 ? 'success' : 'error' };
  };

  return {
    title: a.name,
    subtitle: `${when} · ${virtual ? t('detail.sportVirtual') : t('detail.sportRide')}`,
    virtual,
    keyNumbers: [
      { key: 'distance', label: t('detail.distance'), value: a.distanceM != null ? `${num(a.distanceM / 1000, 1)} km` : null },
      { key: 'time', label: t('detail.time'), value: a.movingTimeSec != null ? clock(a.movingTimeSec) : null },
      { key: 'power', label: a.deviceWatts !== true ? t('detail.powerEstimated') : t('detail.power'), value: opt(a.avgPowerW, ' W'), primary: true },
      { key: 'hr', label: t('detail.heartRate'), value: opt(a.avgHeartrate, ' bpm') },
      { key: 'elevation', label: t('detail.elevationGain'), value: opt(a.elevationGainM, ' m') },
      { key: 'cadence', label: t('detail.cadence'), value: opt(a.avgCadence, ' rpm') },
    ],
    summary: {
      type: benefit && benefit in CATEGORY_LABELS
        ? { label: CATEGORY_LABELS[benefit as keyof typeof CATEGORY_LABELS], tone: BENEFIT_TONE[benefit] ?? 'primary' } : null,
      description: a.description?.trim() || null,
      figures: [
        { key: 'tss', label: t('detail.tss'), value: opt(metric('training_stress_score')) },
        { key: 'if', label: t('detail.if'), value: opt(if_, '', 2) },
        { key: 'np', label: t('detail.np'), value: opt(np, ' W') },
        { key: 'vi', label: t('detail.vi'), value: opt(metric('variability_index'), '', 2) },
      ],
    },
    zones: zoneKind && zoneTotal > 0 ? {
      kind: zoneKind,
      // Z6–Z7 (Coggan's anaerobic and neuromuscular zones) only when the ride reached them
      zones: ZONES.filter((z) => z in zoneSeconds && (z <= 'Z5' || zoneSeconds[z]! > 0)).map((z) => ({ zone: z, fraction: zoneSeconds[z]! / zoneTotal, time: clock(zoneSeconds[z]!) })),
    } : null,
    efficiency: [
      { key: 'if', label: t('detail.if'), value: opt(if_, '', 2), unit: t('detail.if'), delta: change(if_, previous?.intensityFactor, 2, (value) => t('detail.vsPrevious', { value })) },
      { key: 'np', label: t('detail.np'), value: opt(np), unit: t('detail.npUnit'), delta: change(np, previous?.normalizedPowerW, 0, (value) => `${value} W`) },
    ],
    stats: {
      heart: { value: opt(a.avgHeartrate), hint: a.maxHeartrate != null ? t('detail.hrMax', { value: num(a.maxHeartrate) }) : null, trend: buckets(streams?.heartrate ?? [], TREND_POINTS) },
      elevation: { value: opt(a.elevationGainM), hint: max(streams?.altitude) != null ? t('detail.altitudeMax', { value: num(max(streams?.altitude)!) }) : null, trend: buckets(streams?.altitude ?? [], TREND_POINTS) },
      cadence: { value: opt(a.avgCadence), hint: a.maxCadence != null ? t('detail.cadenceMax', { value: num(a.maxCadence) }) : null, trend: buckets(streams?.cadence ?? [], TREND_POINTS) },
    },
    stream: streams?.time?.length ? {
      time: streams.time,
      power: streams.power ?? [],
      hr: streams.heartrate ?? [],
      altitude: streams.altitude ?? [],
      cadence: streams.cadence ?? [],
      speed: (streams.velocity ?? []).map((v) => (v == null ? null : Math.round(v * 36) / 10)),
    } : null,
    compare: matched && index >= 0 && rides.length >= 2 ? {
      groupId: matched.routeGroupId,
      total: matched.rideCount,
      rank: matched.currentRank,
      similarity: matched.similarityPercent.toFixed(0),
      reverse: matched.directionVariant === 'REVERSE',
      newRecord: matched.newRecord,
      rows: rides.slice(start, start + 3).reverse().map(row),
      all: [...rides].reverse().map(row),
      speed: [
        { key: 'current', value: matched.currentSpeedKmh != null ? `${num(matched.currentSpeedKmh, 1)} km/h` : null },
        speedDelta('previous', matched.changeFromPreviousKmh),
        speedDelta('average', matched.changeFromAverageKmh),
        speedDelta('record', matched.changeFromRecordKmh),
      ],
      trend: rides.map((r) => r.averageSpeedKmh).filter((v): v is number => v != null),
    } : null,
    segments: {
      total: efforts.length,
      rows: efforts.slice(0, TOP_SEGMENTS).map((e) => ({
        id: e.id,
        to: `/segments/${e.segmentId}?effort=${e.id}&fromActivity=${a.id}`,
        name: e.distanceM != null ? `${e.segmentName} (${num(e.distanceM / 1000, 1)} km)` : e.segmentName,
        time: e.elapsedTimeSec != null ? clock(e.elapsedTimeSec) : '—',
        power: e.deviceWatts === true ? opt(e.averagePowerW, ' W') : null,
        record: e.recordAtTime,
        result: segmentResult(e),
      })),
    },
    metrics: a.metrics.filter((m) => m.numericValue != null).map((m) => {
      const meta = getActivityMetricMetadata(m.name);
      return { key: m.name, label: meta.label, description: meta.description, value: formatActivityMetric(m.name, m.numericValue!) };
    }),
  };
}

/**
 * Every how many samples the thinned streams keep one (the backend's step: 1 at full resolution). Lap start/end
 * indexes count full-rate samples, so a lap is cut from a thinned stream at index / step.
 */
export function streamStep(streams: { originalPoints?: number; resolution?: string } | undefined): number {
  const resolution = Number(streams?.resolution);
  const original = streams?.originalPoints ?? 0;
  return !Number.isFinite(resolution) || resolution <= 0 || original <= resolution ? 1 : Math.ceil(original / resolution);
}
