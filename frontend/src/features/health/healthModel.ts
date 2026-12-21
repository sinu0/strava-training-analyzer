import type { HealthDay, HealthOverview, RecoveryStatus } from '@/types/health';
import type { TrendChartProps } from '@/ui';

import type { healthMessages } from './messages';

type Translate = ReturnType<typeof healthMessages.useT>;

export type HealthTab = 'heart' | 'sleep' | 'energy';
export type HealthMetricKey = 'hrv' | 'rhr' | 'sleepScore' | 'sleepDuration' | 'bodyBattery' | 'stress';

export interface HealthMetric {
  key: HealthMetricKey;
  label: string;
  description: string;
  /** Display-ready value; null = missing (calm dash). */
  value: string | null;
  /** Neutral trend arrow beside a present value. */
  trend: 'up' | 'down' | 'flat' | null;
}

export type HealthChart = { key: string; title: string } & Pick<TrendChartProps, 'data' | 'series' | 'kind' | 'reference' | 'yDomain' | 'unit'>;

export interface HealthViewModel {
  /** Subtitle: the backend's recovery description. */
  lead: string;
  recovery: { score: number | null; level: string; description: string; alerts: string[] };
  metrics: HealthMetric[];
  tabs: Record<HealthTab, { charts: HealthChart[]; hasData: boolean }>;
}

export interface HealthModelInput {
  overview?: HealthOverview | null;
  timeline?: HealthDay[] | null;
  recovery?: RecoveryStatus | null;
  t: Translate;
  locale: string;
}

/** Backend sends the stable `directionCode` (RISING | FALLING | FLAT); the Polish `direction` text is display-only. */
const trend = (code?: string | null): HealthMetric['trend'] => (code === 'RISING' ? 'up' : code === 'FALLING' ? 'down' : 'flat');
const hours = (seconds: number | null) => (seconds != null ? +(seconds / 3600).toFixed(1) : null);

function sleepLabel(seconds: number | null): string | null {
  if (seconds == null) return null;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

/** Maps the health overview, the 30-day timeline and the recovery status onto `HealthViewModel` (pure; `HealthPage` feeds it). */
export function buildHealthModel({ overview, timeline, recovery, t, locale }: HealthModelInput): HealthViewModel {
  const day = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
  const points = (timeline ?? []).map((d) => ({
    date: day(d.date),
    hrv: d.hrvRmssd != null ? Math.round(d.hrvRmssd) : null,
    restingHr: d.restingHrBpm,
    sleepScore: d.sleepScore,
    sleepHours: hours(d.sleepDurationSeconds),
    bodyBattery: d.bodyBattery,
    stress: d.stressAvg,
  }));
  const stages = (timeline ?? []).filter((d) => d.deepSleepSeconds != null).map((d) => ({
    date: day(d.date),
    deep: hours(d.deepSleepSeconds),
    light: hours(d.lightSleepSeconds),
    rem: hours(d.remSleepSeconds),
    awake: hours(d.awakeSleepSeconds),
  }));
  const has = (...keys: Array<keyof (typeof points)[number]>) => points.some((p) => keys.some((key) => p[key] != null));
  const area = (key: keyof (typeof points)[number] & string, title: string, label: string, extra: Partial<HealthChart> = {}): HealthChart =>
    ({ key, title, data: points, series: [{ key, label }], ...extra });

  const metrics: HealthMetric[] = overview ? [
    { key: 'hrv', label: t('metrics.hrv'), description: t('metrics.hrvSecondary'), trend: trend(overview.hrvTrend.directionCode),
      value: overview.hrvTrend.current != null ? `${Math.round(overview.hrvTrend.current)} ms` : null },
    { key: 'rhr', label: t('metrics.restingHr'), description: t('metrics.restingHrSecondary'), trend: trend(overview.restingHrTrend.directionCode),
      value: overview.restingHrTrend.current != null ? `${overview.restingHrTrend.current} bpm` : null },
    { key: 'sleepScore', label: t('metrics.sleepScore'), description: t('metrics.sleepScoreSecondary'), trend: null,
      value: overview.sleepTrend.latestScore != null ? `${overview.sleepTrend.latestScore}` : null },
    { key: 'sleepDuration', label: t('metrics.sleepDuration'), description: t('metrics.sleepDurationSecondary'), trend: null,
      value: sleepLabel(overview.sleepTrend.avgDurationSeconds) },
    { key: 'bodyBattery', label: t('metrics.bodyBattery'), description: t('metrics.bodyBatterySecondary'), trend: null,
      value: overview.latest?.bodyBattery != null ? `${overview.latest.bodyBattery}` : null },
    { key: 'stress', label: t('metrics.stress'), description: t('metrics.stressSecondary'), trend: null,
      value: overview.stressTrend.current != null ? `${overview.stressTrend.current}` : null },
  ] : [];

  return {
    lead: recovery?.description ?? t('subtitle'),
    recovery: {
      score: recovery?.score ?? null,
      level: recovery?.level ?? t('recovery.noLevel'),
      description: recovery?.score == null ? t('recovery.noScoreDescription') : t('recovery.subtitle'),
      alerts: recovery?.alerts ?? [],
    },
    metrics,
    tabs: {
      heart: {
        hasData: has('hrv', 'restingHr'),
        charts: [
          area('hrv', t('charts.hrv'), t('metrics.hrv'), { unit: 'ms',
            reference: overview?.hrvTrend.periodAvg != null ? { value: Math.round(overview.hrvTrend.periodAvg) } : null }),
          area('restingHr', t('charts.restingHr'), t('metrics.restingHr'), { unit: 'bpm', yDomain: ['dataMin - 2', 'dataMax + 2'],
            reference: overview?.restingHrTrend.avg != null ? { value: Math.round(overview.restingHrTrend.avg) } : null }),
        ],
      },
      sleep: {
        hasData: has('sleepScore', 'sleepHours') || stages.length > 0,
        charts: [
          area('sleepScore', t('charts.sleepScore'), t('metrics.sleepScore'), { yDomain: [0, 100], reference: { value: 80 } }),
          { key: 'sleepStages', title: t('charts.sleepStages'), kind: 'bars', data: stages, unit: 'h', series: [
            { key: 'deep', label: t('stages.deep') }, { key: 'light', label: t('stages.light') }, { key: 'rem', label: t('stages.rem') },
            { key: 'awake', label: t('stages.awake'), muted: true },
          ] },
        ],
      },
      energy: {
        hasData: has('bodyBattery', 'stress'),
        charts: [
          area('bodyBattery', t('charts.bodyBattery'), t('metrics.bodyBattery'), { yDomain: [0, 100], reference: { value: 70 } }),
          area('stress', t('charts.stress'), t('metrics.stress'), { yDomain: [0, 100], reference: { value: 40 } }),
        ],
      },
    },
  };
}
