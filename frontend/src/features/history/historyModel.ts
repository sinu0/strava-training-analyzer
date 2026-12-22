import type { ActivitySummary } from '@/types/activity';
import type { Tone } from '@/ui';
import { dayOf, formatDateTime, formatDuration } from '@/utils/formatters';
import { parseLocalDate } from '@/utils/localDate';
import { routeGeometryFromPolyline } from '@/utils/map';
import { CATEGORY_LABELS } from '@/utils/workoutCategory';

/** One ride of the history table, display-ready (`HistoryView` turns it into cells). */
export interface HistoryRow {
  id: string;
  to: string;
  name: string;
  /** "10.11.2026, 10:49 · Trenażer". */
  meta: string;
  virtual: boolean;
  /** A bike ride; anything else (gym, run, walk) gets a neutral icon. */
  ride: boolean;
  /** The figures a phone shows under the name: "34,4 km · 1:37:01 · 150 W"; a gym session has only its time. */
  summary: string;
  distance: string;
  time: string;
  power: string;
  hr: string;
  elevation: string;
  score: string | null;
  type: { label: string; tone: Tone } | null;
  segments: number;
  records: number;
  route: { path: string; start: [number, number] } | null;
}

/** Training-effect codes the list shows; endurance and recovery read as calm blue, the rest in the accent. */
const BENEFIT_TONE: Record<string, Tone> = { RECOVERY: 'info', ENDURANCE: 'info' };

/** Stored sport types of bike rides (backend `SportTypes`). */
const CYCLING = new Set(['cycling', 'ride', 'virtual_ride', 'virtualride']);

const clock = (seconds: number) => formatDuration(seconds, 'clock');

function route(polyline?: string | null): HistoryRow['route'] {
  const geometry = routeGeometryFromPolyline(polyline);
  return geometry ? { path: geometry.path, start: geometry.start } : null;
}

/** Maps API rides onto table rows; `virtualLabel` names trainer rides in the meta line. */
export function toHistoryRows(items: ActivitySummary[], locale: string, virtualLabel: string): HistoryRow[] {
  const decimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return items.map((item) => {
    // `indoor` also covers trainer rides Strava files as plain rides (a head unit on a smart trainer)
    const virtual = !!item.indoor || item.sportType.toLowerCase().includes('virtual');
    const date = formatDateTime(item.startedAt, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }, locale);
    const benefit = item.primaryBenefit && item.primaryBenefit in CATEGORY_LABELS ? item.primaryBenefit as keyof typeof CATEGORY_LABELS : null;
    const distance = item.distanceM > 0 ? `${decimal.format(item.distanceM / 1000)} km` : '—';
    const time = clock(item.movingTimeSec);
    const power = item.avgPowerW != null ? `${Math.round(item.avgPowerW)} W` : '—';
    return {
      id: item.id,
      to: `/activities/${item.id}`,
      name: item.name,
      meta: virtual ? `${date}  •  ${virtualLabel}` : date,
      virtual,
      ride: CYCLING.has(item.sportType.toLowerCase()),
      summary: [distance, time, power].filter((figure) => figure !== '—').join(' · '),
      distance,
      time,
      power,
      hr: item.avgHeartrate != null ? `${Math.round(item.avgHeartrate)} bpm` : '—',
      elevation: item.elevationGainM != null ? `${Math.round(item.elevationGainM)} m` : '—',
      score: item.trainingScore != null ? String(Math.round(item.trainingScore)) : null,
      type: benefit ? { label: CATEGORY_LABELS[benefit], tone: BENEFIT_TONE[benefit] ?? 'primary' } : null,
      segments: item.segmentCount ?? 0,
      records: item.newRecordCount ?? 0,
      route: route(item.summaryPolyline),
    };
  });
}

/** Date-range presets of the filter; `custom` when the URL range matches none. */
export type RangePreset = 'all' | '30' | '42' | 'year' | 'custom';

export function presetRange(preset: Exclude<RangePreset, 'custom'>, today: string): { from: string; to: string } {
  if (preset === 'all') return { from: '', to: '' };
  if (preset === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: today };
  const start = new Date(`${today}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - Number(preset) + 1);
  return { from: start.toISOString().slice(0, 10), to: today };
}

export function rangePreset(from: string, to: string, today: string): RangePreset {
  for (const preset of ['all', '30', '42', 'year'] as const) {
    const range = presetRange(preset, today);
    if (range.from === from && range.to === to) return preset;
  }
  return 'custom';
}

/** Rows of one calendar day, labelled ("poniedziałek, 9 listopada"); days keep the order of first appearance. */
export interface HistoryDayGroup { date: string; label: string; rows: HistoryRow[] }

export function groupRowsByDay(items: ActivitySummary[], rows: HistoryRow[], locale: string): HistoryDayGroup[] {
  const grouped = new Map<string, HistoryRow[]>();
  for (const [index, item] of items.entries()) {
    const date = dayOf(item.startedAt);
    grouped.set(date, [...(grouped.get(date) ?? []), rows[index]!]);
  }
  return [...grouped.entries()].map(([date, dayRows]) => ({
    date, rows: dayRows, label: parseLocalDate(date).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  }));
}
