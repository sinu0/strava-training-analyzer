import type { SegmentDetail } from '@/types/segments';
import { formatDateTime, formatDuration } from '@/utils/formatters';

import type { segmentsMessages } from './messages';

type T = ReturnType<typeof segmentsMessages.useT>;

export interface SegmentEffortRow {
  id: string;
  /** Ride the effort belongs to (its segments tab). */
  to: string;
  date: string;
  activity: string | null;
  power: string | null;
  hr: string | null;
  cadence: string | null;
  time: string | null;
  /** Podium place 1–3 with its spoken name; null otherwise. */
  trophy: { rank: 1 | 2 | 3; label: string } | null;
}

/** Display-ready segment detail (`SegmentDetailView` adds icons and layout). */
export interface SegmentDetailModel {
  title: string;
  subtitle: string;
  /** Historical backfill not finished: records are "best in available data". */
  partialRecords: boolean;
  keyNumbers: Array<{ key: string; label: string; value: string | null; primary?: boolean }>;
  /** At least one effort has a time, so the progress chart has something to draw. */
  hasProgress: boolean;
  efforts: SegmentEffortRow[];
}

const PODIUM = { 1: 'gold', 2: 'silver', 3: 'bronze' } as const;

export function clock(seconds?: number | null) {
  return seconds == null ? null : formatDuration(seconds, 'clock');
}

export function buildSegmentDetailModel({ detail, t, locale }: { detail: SegmentDetail; t: T; locale: string }): SegmentDetailModel {
  const { segment, efforts } = detail;
  const num = (value: number, digits: number) => value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const opt = (value: number | null | undefined, unit: string) => (value != null ? `${value} ${unit}` : null);
  return {
    title: segment.name,
    subtitle: [segment.city, segment.country].filter(Boolean).join(' · ') || t('detail.defaultSubtitle'),
    partialRecords: !detail.personalBestConfirmed,
    keyNumbers: [
      { key: 'distance', label: t('detail.metricDistance'), value: segment.distanceM != null ? `${num(segment.distanceM / 1000, 2)} km` : null },
      { key: 'best', label: t('detail.metricBestTime'), value: clock(segment.bestElapsedTimeSec), primary: true },
      { key: 'attempts', label: t('detail.metricOwnAttempts'), value: String(segment.effortCount) },
      { key: 'grade', label: t('detail.metricAvgGrade'), value: segment.averageGrade != null ? `${num(segment.averageGrade, 1)} %` : null },
      {
        key: 'elevation', label: t('detail.metricElevationDiff'),
        value: segment.elevationHighM != null && segment.elevationLowM != null ? `${Math.round(segment.elevationHighM - segment.elevationLowM)} m` : null,
      },
    ],
    hasProgress: efforts.some((effort) => effort.elapsedTimeSec != null),
    efforts: efforts.map((effort) => {
      const rank = effort.personalRank;
      return {
        id: effort.id,
        to: `/activities/${effort.activityId}?tab=segments`,
        date: formatDateTime(effort.startedAt, { dateStyle: 'medium', timeStyle: 'short' }, locale),
        activity: effort.activityName ?? null,
        power: opt(effort.averagePowerW, 'W'),
        hr: opt(effort.averageHeartrate, 'bpm'),
        cadence: opt(effort.averageCadence, 'rpm'),
        time: clock(effort.elapsedTimeSec),
        trophy: rank === 1 || rank === 2 || rank === 3
          ? { rank, label: t('detail.trophyLabel', { name: t(`detail.trophy.${PODIUM[rank]}`), rank }) } : null,
      };
    }),
  };
}

/** Next selection after ticking an effort: up to three, the reference moves to the first left when it is unticked. */
export function toggleEffort(selected: string[], reference: string | undefined, effortId: string): { selected: string[]; reference: string | undefined } {
  if (selected.includes(effortId)) {
    const next = selected.filter((id) => id !== effortId);
    return { selected: next, reference: reference === effortId ? next[0] : reference };
  }
  return { selected: selected.length < 3 ? [...selected, effortId] : selected, reference };
}
