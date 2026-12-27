import { toProfileSegments } from '@/features/workout/chart/workoutChartUtils';
import type { TrainingPlan, WorkoutDeliveryCapability, WorkoutExecution } from '@/types/training';
import type { PowerProfileSegment } from '@/ui';

import { heldElsewhere } from './deviceIdentity';

import type { workoutMessages } from './messages';

type T = ReturnType<typeof workoutMessages.useT>;

/** Display-ready scheduled workout (`ScheduledWorkoutView` adds icons and layout). */
export interface ScheduledWorkoutModel {
  title: string;
  subtitle: string;
  /** The planned description when it says more than the title. */
  description: string | null;
  keyNumbers: Array<{ key: string; label: string; value: string | null; primary?: boolean }>;
  profile: PowerProfileSegment[];
  profileAriaLabel: string;
  /** This workout's execution is running or paused: the main button resumes it. */
  resumeExecutionId: string | null;
  /** Another workout is active, or this one runs on another device: start is blocked. */
  blocked: boolean;
  /** Garmin delivery; null while the capabilities load. */
  garmin: { available: boolean; reason: string | null } | null;
}

export function buildScheduledWorkoutModel({ plan, active, capabilities, t }: {
  plan: TrainingPlan; active?: WorkoutExecution | null; capabilities?: WorkoutDeliveryCapability[]; t: T;
}): ScheduledWorkoutModel {
  const title = plan.workoutTemplateName ?? plan.plannedDescription ?? t('scheduled.untitled');
  const resumable = active?.scheduledWorkoutId === plan.id && (active.status === 'RUNNING' || active.status === 'PAUSED');
  const garmin = capabilities?.find((capability) => capability.method === 'GARMIN');
  return {
    title,
    subtitle: t('scheduled.subtitle', { date: plan.date, revision: plan.workoutTemplateRevision ?? 'legacy' }),
    description: plan.plannedDescription && plan.plannedDescription !== title ? plan.plannedDescription : null,
    keyNumbers: [
      { key: 'time', label: t('scheduled.time'), value: plan.plannedDurationMin != null ? `${plan.plannedDurationMin} min` : null },
      { key: 'ftp', label: t('scheduled.ftpAtExecution'), value: plan.ftpWatts ? `${plan.ftpWatts} W` : null, primary: true },
      { key: 'tss', label: 'TSS', value: plan.plannedTss != null ? String(plan.plannedTss) : null },
    ],
    profile: toProfileSegments(plan.workoutStepsSnapshot ?? []),
    profileAriaLabel: t('scheduled.profileAriaLabel', { name: title, minutes: plan.plannedDurationMin ?? '—' }),
    resumeExecutionId: resumable && active ? active.id : null,
    blocked: Boolean(active && (active.scheduledWorkoutId !== plan.id || heldElsewhere(active))),
    garmin: garmin ? { available: garmin.status === 'AVAILABLE', reason: garmin.reason } : null,
  };
}
