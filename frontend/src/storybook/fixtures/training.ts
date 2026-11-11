import type { CalendarActivity, CalendarDay, TrainingPlan, WorkoutStep, WorkoutTemplate } from '@/types/training';
import type { TrainingContext, WeeklyReview } from '@/types/trainingContext';
import { localDate } from '@/utils/localDate';

/** 2×20 min sweet spot: warm-up, intervals, cool-down. */
export const sweetSpotSteps: WorkoutStep[] = [
  { type: 'warmup', name: 'Rozgrzewka', durationSec: 600, powerPctFtpLow: 50, powerPctFtpHigh: 75 },
  { type: 'interval', name: 'Sweet spot', repeat: 2, onDurationSec: 1200, onPowerPctFtpLow: 88, onPowerPctFtpHigh: 93, offDurationSec: 300, offPowerPctFtpLow: 55, offPowerPctFtpHigh: 55 },
  { type: 'cooldown', name: 'Schłodzenie', durationSec: 600, powerPctFtpLow: 65, powerPctFtpHigh: 45 },
];

const vo2Steps: WorkoutStep[] = [
  { type: 'warmup', durationSec: 900, powerPctFtpLow: 50, powerPctFtpHigh: 80 },
  { type: 'interval', repeat: 5, onDurationSec: 180, onPowerPctFtpLow: 110, onPowerPctFtpHigh: 120, offDurationSec: 180, offPowerPctFtpLow: 50, offPowerPctFtpHigh: 50 },
  { type: 'cooldown', durationSec: 600, powerPctFtpLow: 60, powerPctFtpHigh: 40 },
];

const enduranceSteps: WorkoutStep[] = [
  { type: 'warmup', durationSec: 600, powerPctFtpLow: 50, powerPctFtpHigh: 65 },
  { type: 'steady', durationSec: 5400, powerPctFtpLow: 65, powerPctFtpHigh: 72 },
  { type: 'cooldown', durationSec: 600, powerPctFtpLow: 60, powerPctFtpHigh: 45 },
];

export const sweetSpotTemplate: WorkoutTemplate = {
  id: 'tpl-ss-2x20', revision: 3, name: 'Sweet Spot 2×20', category: 'SWEET_SPOT',
  description: 'Dwa 20-minutowe bloki na 88–93% FTP. Buduje wytrzymałość progową przy umiarkowanym zmęczeniu.',
  targetTss: 78, targetDurationMin: 70, relativeEffort: 6, intensityFactor: 0.84,
  steps: sweetSpotSteps, createdBy: 'SYSTEM', createdAt: '2026-09-01T08:00:00Z',
};

export const workoutTemplates: WorkoutTemplate[] = [
  sweetSpotTemplate,
  { ...sweetSpotTemplate, id: 'tpl-vo2-5x3', name: 'VO2max 5×3', category: 'VO2MAX', description: 'Pięć 3-minutowych powtórzeń na 110–120% FTP.', targetTss: 72, targetDurationMin: 55, relativeEffort: 8, intensityFactor: 0.89, steps: vo2Steps },
  { ...sweetSpotTemplate, id: 'tpl-end-2h', name: 'Wytrzymałość 1h50', category: 'ENDURANCE', description: null, targetTss: 85, targetDurationMin: 110, relativeEffort: 4, intensityFactor: 0.68, steps: enduranceSteps },
];

/** Date `offset` days from today, so calendar stories always land in the visible month. */
export function dayFromToday(offset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return localDate(date);
}

export function trainingPlan(overrides: Partial<TrainingPlan> = {}): TrainingPlan {
  return {
    id: 'plan-1', date: dayFromToday(0), plannedType: 'SWEET_SPOT', plannedTss: 78, plannedDurationMin: 70,
    plannedDescription: 'Sweet Spot 2×20', actualActivityId: null, compliancePct: null, programId: null,
    workoutTemplateId: sweetSpotTemplate.id, workoutTemplateRevision: 3, workoutTemplateName: sweetSpotTemplate.name,
    workoutStepsSnapshot: sweetSpotSteps, ftpWatts: 265, targetPowerLowW: 233, targetPowerHighW: 246,
    sessionRole: 'THRESHOLD_QUALITY', status: 'PLANNED', notes: null,
    ...overrides,
  };
}

export const calendarRide: CalendarActivity = {
  id: '14820311', name: 'Poranny sweet spot', sportType: 'Ride', durationMin: 72, distanceKm: 38.4, tss: 81,
};

const projection = (offset: number, tsb: number) => ({
  plannedTss: 70, projectedCtl: 62 + offset * 0.4, projectedAtl: 68 + offset * 0.8, projectedTsb: tsb,
  projectedReadiness: 72, dayType: 'BUILD', dayLabel: 'Budowanie', taperDay: false,
});

/** A completed day with execution assessment. */
export const completedDay: CalendarDay = {
  date: dayFromToday(-2),
  planned: trainingPlan({ id: 'plan-done', date: dayFromToday(-2), status: 'COMPLETED', actualActivityId: calendarRide.id, compliancePct: 96 }),
  actual: calendarRide, compliance: 96,
  execution: {
    outcome: 'ON_TARGET', label: 'Zgodnie z planem', description: 'Bodziec i czas zgodne z celem treningu.',
    score: 94, tssCompliance: 1.04, durationCompliance: 1.03, intervalCompliance: 0.92, zoneCompliance: 0.88, stimulusMatch: true,
  },
};

/** A planned day with an adjustment suggestion. */
export const plannedDay: CalendarDay = {
  date: dayFromToday(1),
  planned: trainingPlan({ id: 'plan-next', date: dayFromToday(1) }),
  actual: null, compliance: null, projection: projection(1, -8),
  adjustment: { type: 'REDUCE_INTENSITY', title: 'Obniż intensywność', description: 'TSB spada poniżej −10; zamień na wytrzymałość Z2.' },
};

export const skippedDay: CalendarDay = {
  date: dayFromToday(-4),
  planned: trainingPlan({ id: 'plan-skip', date: dayFromToday(-4), status: 'SKIPPED', plannedType: 'VO2MAX', workoutTemplateName: 'VO2max 5×3' }),
  actual: null, compliance: null,
};

/** Unplanned ride only (no plan). */
export const unplannedRideDay: CalendarDay = { date: dayFromToday(-1), planned: null, actual: { ...calendarRide, id: '14820399', name: 'Kawa z ekipą', tss: 45, durationMin: 95 }, compliance: null };

/** Two sessions on one day (double day). */
export const doubleDay: CalendarDay = {
  date: dayFromToday(3),
  sessions: [
    { planned: trainingPlan({ id: 'plan-am', date: dayFromToday(3), plannedType: 'RECOVERY', workoutTemplateName: 'Regeneracja 45', plannedTss: 25, sessionRole: 'RECOVERY' }), actual: null, compliance: null },
    { planned: trainingPlan({ id: 'plan-pm', date: dayFromToday(3) }), actual: null, compliance: null },
  ],
  planned: trainingPlan({ id: 'plan-am', date: dayFromToday(3), plannedType: 'RECOVERY', workoutTemplateName: 'Regeneracja 45', plannedTss: 25 }),
  actual: null, compliance: null, projection: projection(3, -4),
};

export const calendarDays: CalendarDay[] = [
  skippedDay, completedDay, unplannedRideDay, plannedDay, doubleDay,
  ...[5, 7, 9, 12].map((offset, index): CalendarDay => ({
    date: dayFromToday(offset), planned: trainingPlan({ id: `plan-f${index}`, date: dayFromToday(offset), plannedType: 'ENDURANCE', workoutTemplateName: 'Wytrzymałość 1h50', plannedTss: 85 }),
    actual: null, compliance: null, projection: projection(offset, -6 + index * 4),
  })),
];

/** Same range the calendar asks for: the current month. */
export function currentMonthRange(): { from: string; to: string } {
  const now = new Date();
  return { from: localDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: localDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
}

export const trainingContext: TrainingContext = {
  asOf: dayFromToday(0), revision: 4, goalType: 'FTP', targetValue: 280, deadline: '2027-03-31', environment: 'MIXED', timezone: 'Europe/Warsaw',
  availableMinutes: { MONDAY: 0, TUESDAY: 75, WEDNESDAY: 60, THURSDAY: 75, SATURDAY: 180, SUNDAY: 150 },
  constraints: [{ from: '2026-12-22', to: '2026-12-28', type: 'BLOCKED', note: 'Święta u rodziny' }],
};

export const weeklyReview: WeeklyReview = {
  from: '2026-11-02', to: '2026-11-08', plannedSessions: 5, completedSessions: 4, activityCount: 5,
  plannedMinutes: 420, actualMinutes: 395, averageRpe: 6.4, completionRatio: 0.8, feedbackCount: 3,
  algorithmVersion: 'weekly-review-v2', availability: 'AVAILABLE',
  reasons: ['Pominięto jeden trening VO2max.', 'Długa jazda wykonana zgodnie z planem.'],
  recommendation: 'Utrzymaj obciążenie; dodaj jeden dzień regeneracji przed kolejnym blokiem.',
};

/** Review with no minutes and no RPE: the panel shows "no data", never 0. */
export const weeklyReviewMissing: WeeklyReview = {
  ...weeklyReview, plannedMinutes: undefined, actualMinutes: undefined, averageRpe: undefined, completionRatio: undefined, feedbackCount: 0, reasons: [],
};
