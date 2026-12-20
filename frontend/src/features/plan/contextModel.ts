import type { TrainingConstraint, TrainingContext, WeeklyReview } from '@/types/trainingContext';

export const WEEK_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'] as const;

/** Planned minutes over the week; an empty day (unknown) counts as 0. */
export function weeklyMinutes(available: TrainingContext['availableMinutes']): number {
  return WEEK_DAYS.reduce((sum, key) => sum + (available[key] ?? 0), 0);
}

/** A draft constraint can be added when its range is complete and ordered and it is not already listed. */
export function canAddConstraint(draft: TrainingConstraint, existing: TrainingConstraint[]): boolean {
  if (!draft.from || !draft.to || draft.from > draft.to) return false;
  return !existing.some((item) => item.from === draft.from && item.to === draft.to && item.type === draft.type && item.note === draft.note);
}

/** A day field change: an empty field removes the day (unknown), never stores 0. */
export function setDayMinutes(available: TrainingContext['availableMinutes'], day: (typeof WEEK_DAYS)[number], value: string): TrainingContext['availableMinutes'] {
  const next = { ...available };
  if (value === '') delete next[day]; else next[day] = Number(value);
  return next;
}

export interface ReviewModel {
  /** Formatted week range ("2 lis – 8 lis"). */
  from: string;
  to: string;
  recommendation: string;
  sessions: string;
  /** Null = no data (never 0). */
  minutes: string | null;
  rpe: string | null;
  activities: number;
  feedbackCount: number;
  reasons: string[];
}

/** Last week's review for display; missing minutes or RPE stay null so the view shows "no data". */
export function buildReviewModel(review: WeeklyReview, locale: string): ReviewModel {
  const day = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return {
    from: day(review.from),
    to: day(review.to),
    recommendation: review.recommendation,
    sessions: `${review.completedSessions} / ${review.plannedSessions}`,
    minutes: review.actualMinutes == null || review.plannedMinutes == null ? null : `${review.actualMinutes} / ${review.plannedMinutes}`,
    rpe: review.averageRpe == null ? null : review.averageRpe.toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }),
    activities: review.activityCount,
    feedbackCount: review.feedbackCount,
    reasons: review.reasons,
  };
}
