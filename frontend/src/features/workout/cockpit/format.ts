import type { WorkoutStep } from '@/types/training';
import { formatDuration } from '@/utils/formatters';

import { cockpitMessages } from './messages';

export const formatClock = (milliseconds: number): string => formatDuration(Math.floor(milliseconds / 1000), 'clock');

export function formatDurationShort(seconds: number | undefined): string {
  return seconds == null ? 'LAP' : formatDuration(seconds, 'text');
}

export function stepLabel(step: WorkoutStep | undefined, index: number): string {
  if (!step) return cockpitMessages.t('format.workoutEnd');
  return step.name ?? cockpitMessages.t(`format.stepNames.${step.type}`) ?? cockpitMessages.t('format.stepFallback', { index: index + 1 });
}

export interface StepTargetText {
  pct: string;
  watts: string;
  lowWatts: number | null;
  highWatts: number | null;
}

/** Planned intensity of a step as text, including the live intensity adjustment. */
export function stepTargetText(step: WorkoutStep | undefined, ftpWatts: number | null, adjustmentPct: number): StepTargetText {
  const low = step?.powerPctFtpLow ?? step?.onPowerPctFtpLow;
  const high = step?.powerPctFtpHigh ?? step?.onPowerPctFtpHigh ?? low;
  if (low == null || high == null) return { pct: cockpitMessages.t('format.anyIntensity'), watts: '—', lowWatts: null, highWatts: null };
  const factor = 1 + adjustmentPct / 100;
  const lowPct = Math.round(low * factor);
  const highPct = Math.round(high * factor);
  // written in riding order: a cooldown runs from its high end down (see ergController stepTarget)
  const falling = step?.type === 'cooldown';
  const span = (a: number, b: number) => (a === b ? `${a}` : falling ? `${b}–${a}` : `${a}–${b}`);
  const pct = `${span(lowPct, highPct)}%`;
  if (ftpWatts == null) return { pct, watts: '—', lowWatts: null, highWatts: null };
  const lowWatts = Math.round((ftpWatts * low * factor) / 100);
  const highWatts = Math.round((ftpWatts * high * factor) / 100);
  return { pct, watts: span(lowWatts, highWatts), lowWatts, highWatts };
}
