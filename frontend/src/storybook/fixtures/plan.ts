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
  { type: 'cooldown', name: 'Cool-down', durationSec: 600, powerPctFtpLow: 60, powerPctFtpHigh: 40 },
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

function plan(date: string, name: string, tss: number, minutes: number, status: TrainingPlan['status']): TrainingPlan {
  return {
    id: `plan-${date}`, date, plannedType: name, plannedTss: tss, plannedDurationMin: minutes, plannedDescription: null,
    actualActivityId: status === 'COMPLETED' ? `ride-${date}` : null, compliancePct: status === 'COMPLETED' ? 96 : null,
    programId: null, workoutTemplateId: 'template-4', workoutTemplateName: name, targetPowerLowW: 225, targetPowerHighW: 236,
    status, notes: null,
  };
}

/** Calendar days for the month the Plan calendar opens on (it uses the real current month). */
export function calendarMonth(now = new Date()): { from: string; to: string; days: CalendarDay[] } {
  const year = now.getFullYear();
  const month = now.getMonth();
  const last = new Date(year, month + 1, 0).getDate();
  const days: CalendarDay[] = [];
  for (let d = 1; d <= last; d += 1) {
    const date = localDate(new Date(year, month, d));
    const weekday = new Date(year, month, d).getDay();
    const past = d < now.getDate();
    const session = weekday === 2 ? ['Sweet spot 3×12', 82, 75] as const
      : weekday === 4 ? ['Threshold 4×8', 88, 70] as const
        : weekday === 6 ? ['Endurance 2 h', 105, 120] as const : null;
    const planned = session ? plan(date, session[0], session[1], session[2], past ? 'COMPLETED' : 'PLANNED') : null;
    const actual = planned && past ? { id: `ride-${date}`, name: session?.[0] ?? '', sportType: 'Ride', durationMin: session?.[2] ?? 0, distanceKm: 38, tss: (session?.[1] ?? 0) - 3 } : null;
    days.push({ date, planned, actual, compliance: actual ? 96 : null });
  }
  return { from: localDate(new Date(year, month, 1)), to: localDate(new Date(year, month, last)), days };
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

/** Seeds for every Plan tab. */
export function planQueries(): Array<[readonly unknown[], unknown]> {
  const month = calendarMonth();
  return [
    [['training-calendar', month.from, month.to], month.days],
    [['workout-templates', undefined], workoutTemplates],
    [['v2', 'planning', 'load-scenario', PLAN_FROM, PLAN_TO], loadScenario],
    [['v2', 'training', 'context'], trainingContext],
    [['v2', 'training', 'weekly-review', undefined], weeklyReview],
  ];
}
