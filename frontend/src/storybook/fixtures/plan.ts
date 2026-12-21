import { loadWindow, monthRange } from '@/features/plan/calendarModel';
import type { LoadScenario } from '@/features/plan/useLoadScenario';
import type { CalendarDay, TrainingPlan, WorkoutStep, WorkoutTemplate } from '@/types/training';
import type { TrainingContext, WeeklyReview } from '@/types/trainingContext';
import { localDate } from '@/utils/localDate';

/** Demo data for Plan `/training` (calendar, library, scenario, context, weekly review). */
export const PLAN_FROM = '2026-11-11';
export const PLAN_TO = '2026-12-22';

export const sweetSpotSteps: WorkoutStep[] = [
  { type: 'warmup', name: 'Warm-up', durationSec: 600, powerPctFtpLow: 50, powerPctFtpHigh: 70 },
  { type: 'interval', name: 'Sweet spot', repeat: 3, onDurationSec: 720, onPowerPctFtpLow: 88, onPowerPctFtpHigh: 92, offDurationSec: 300, offPowerPctFtpLow: 50, offPowerPctFtpHigh: 55 },
  { type: 'cooldown', name: 'Cool-down', durationSec: 600, powerPctFtpLow: 40, powerPctFtpHigh: 60 },
];

const TEMPLATES: Array<[string, WorkoutTemplate['category'], number, number, number]> = [
  ['Recovery spin', 'RECOVERY', 25, 45, 0.55],
  ['Endurance 2 h', 'ENDURANCE', 105, 120, 0.68],
  ['Tempo 2×20', 'TEMPO', 78, 75, 0.8],
  ['Sweet spot 3×12', 'SWEET_SPOT', 82, 75, 0.85],
  ['Threshold 4×8', 'THRESHOLD', 88, 70, 0.9],
  ['VO2max 5×4', 'VO2MAX', 79, 60, 0.92],
];

export const workoutTemplates: WorkoutTemplate[] = TEMPLATES.map(([name, category, targetTss, targetDurationMin, intensityFactor], index) => ({
  id: `template-${index + 1}`,
  revision: 1,
  name,
  category,
  description: `${name} — structured indoor session.`,
  targetTss,
  targetDurationMin,
  relativeEffort: Math.round(targetTss * 1.1),
  intensityFactor,
  steps: sweetSpotSteps,
  createdBy: 'SYSTEM',
  createdAt: '2026-01-10T10:00:00Z',
}));

const at = (date: string) => new Date(`${date}T12:00:00Z`);
const shift = (date: string, days: number) => { const next = at(date); next.setUTCDate(next.getUTCDate() + days); return next.toISOString().slice(0, 10); };
const steady = (minutes: number, pct: number): WorkoutStep => ({ type: 'steady', durationSec: minutes * 60, powerPctFtpLow: pct - 3, powerPctFtpHigh: pct + 3 });

/** The weekly pattern of the plan mockup (Monday first): name, type, TSS, minutes, km; Sunday off. */
const WEEK: Array<[string, WorkoutTemplate['category'], number, number, number] | null> = [
  ['Endurance', 'ENDURANCE', 65, 90, 45],
  ['Tempo 2×20', 'TEMPO', 80, 75, 38],
  ['Regeneracja', 'RECOVERY', 18, 45, 20],
  ['Endurance', 'ENDURANCE', 65, 90, 44],
  ['Sweet Spot 3×12', 'SWEET_SPOT', 88, 95, 41],
  ['VO2max 5×3', 'VO2MAX', 79, 75, 35],
  null,
];

/**
 * Plan days from `from` to `to` around `today`: the mockup week repeated, rides on the past days (the Tuesday two weeks
 * back is missed), the plan ahead, today's session with its profile and a TSB forecast.
 */
export function calendarDays(from: string, to: string, today: string): CalendarDay[] {
  const missed = shift(today, -((at(today).getUTCDay() + 6) % 7) - 13);
  const days: CalendarDay[] = [];
  for (let date = from; date <= to; date = shift(date, 1)) {
    const session = WEEK[(at(date).getUTCDay() + 6) % 7];
    const rode = Boolean(session && date < today && date !== missed);
    const planned: TrainingPlan | null = session ? {
      id: `plan-${date}`, date, plannedType: session[1], plannedTss: session[2], plannedDurationMin: session[3],
      plannedDescription: session[1] === 'RECOVERY' ? 'Bardzo spokojna jazda, niska intensywność. Celem jest pobudzenie regeneracji i utrzymanie rytmu.' : null,
      actualActivityId: rode ? `ride-${date}` : null, compliancePct: rode ? 96 : null, programId: null, workoutTemplateId: null,
      workoutTemplateName: session[0], workoutStepsSnapshot: date === today ? [steady(10, 50), steady(30, 55), steady(5, 45)] : undefined,
      targetPowerLowW: null, targetPowerHighW: null, status: rode ? 'COMPLETED' : 'PLANNED', notes: null,
    } : null;
    days.push({
      date, planned, compliance: rode ? 96 : null,
      actual: rode && session ? { id: `ride-${date}`, name: session[0], sportType: 'Ride', durationMin: session[3], distanceKm: session[4], tss: session[2] - 3 } : null,
      projection: date === today ? { plannedTss: 18, projectedCtl: 64, projectedAtl: 66, projectedTsb: -2, projectedReadiness: 72, dayType: 'EASY', dayLabel: '', taperDay: false } : null,
    });
  }
  return days;
}

export const loadScenario: LoadScenario = {
  from: PLAN_FROM,
  to: PLAN_TO,
  availability: 'AVAILABLE',
  assumptions: ['Zaplanowane sesje zostaną wykonane zgodnie z planem.', 'Dni bez planu liczą się jako odpoczynek (TSS 0).'],
  points: Array.from({ length: 42 }, (_, index) => {
    const date = new Date(`${PLAN_FROM}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + index);
    const plannedTss = [0, 82, 0, 88, 0, 105, 40][index % 7] ?? 0;
    const ctl = 64 + index * 0.18;
    const atl = ctl + Math.sin(index / 1.1) * 9;
    return { date: date.toISOString().slice(0, 10), plannedTss, ctl: Number(ctl.toFixed(1)), atl: Number(atl.toFixed(1)), form: Number((ctl - atl).toFixed(1)) };
  }),
};

export const trainingContext: TrainingContext = {
  revision: 3,
  asOf: '2026-11-11',
  goalType: 'FTP',
  targetValue: 270,
  deadline: '2027-03-31',
  environment: 'MIXED',
  timezone: 'Europe/Warsaw',
  availableMinutes: { MONDAY: 0, TUESDAY: 75, WEDNESDAY: 45, THURSDAY: 75, FRIDAY: 0, SATURDAY: 180, SUNDAY: 120 },
  constraints: [{ type: 'BLOCKED', from: '2026-12-24', to: '2026-12-27', note: 'Święta' }],
};

export const weeklyReview: WeeklyReview = {
  from: '2026-11-02',
  to: '2026-11-08',
  algorithmVersion: 'weekly-review-v2',
  availability: 'AVAILABLE',
  activityCount: 5,
  plannedSessions: 4,
  completedSessions: 4,
  plannedMinutes: 345,
  actualMinutes: 372,
  completionRatio: 1,
  feedbackCount: 5,
  averageRpe: 5.6,
  reasons: ['Wszystkie kluczowe sesje wykonane.', 'RPE zgodne z planem.'],
  recommendation: 'Utrzymaj strukturę; wydłuż sobotnią jazdę wytrzymałościową o 10 minut.',
};

/** Review with no minutes, no RPE and no reasons: the view shows "no data", never 0. */
export const weeklyReviewMissing: WeeklyReview = {
  ...weeklyReview, plannedMinutes: undefined, actualMinutes: undefined, averageRpe: undefined, completionRatio: undefined, feedbackCount: 0, reasons: [],
};

/** Seeds for every Plan tab, with the calendar around `today` (the month grid and the load window). */
export function planQueries(today = localDate()): Array<[readonly unknown[], unknown]> {
  const grid = monthRange(`${today.slice(0, 7)}-01`);
  const window = loadWindow(today);
  return [
    [['training-calendar', grid.from, grid.to], calendarDays(grid.from, grid.to, today)],
    [['training-calendar', window.from, window.to], calendarDays(window.from, window.to, today)],
    [['workout-templates', undefined], workoutTemplates],
    [['v2', 'planning', 'load-scenario', PLAN_FROM, PLAN_TO], loadScenario],
    [['v2', 'training', 'context'], trainingContext],
    [['v2', 'training', 'weekly-review', undefined], weeklyReview],
  ];
}
