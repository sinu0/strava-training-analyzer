import type { LoadScenario } from '@/features/plan/useLoadScenario';
import type { CalendarDay, TrainingPlan, WorkoutStep, WorkoutTemplate } from '@/types/training';

import { calendarMonth, PLAN_FROM, PLAN_TO, planQueries, workoutTemplates } from './plan';

/** Redesigned Plan stories: varied workout profiles and the "no CTL/ATL start point" scenario (long break). */
const warm: WorkoutStep = { type: 'warmup', durationSec: 600, powerPctFtpLow: 50, powerPctFtpHigh: 70 };
const cool: WorkoutStep = { type: 'cooldown', durationSec: 600, powerPctFtpLow: 65, powerPctFtpHigh: 45 };
const steady = (min: number, pct: number): WorkoutStep => ({ type: 'steady', durationSec: min * 60, powerPctFtpLow: pct - 3, powerPctFtpHigh: pct + 3 });
const reps = (repeat: number, onMin: number, onPct: number, offMin: number): WorkoutStep => ({
  type: 'interval', repeat, onDurationSec: onMin * 60, onPowerPctFtpLow: onPct - 2, onPowerPctFtpHigh: onPct + 2,
  offDurationSec: offMin * 60, offPowerPctFtpLow: 50, offPowerPctFtpHigh: 55,
});

const STEPS: WorkoutStep[][] = [
  [steady(45, 50)],
  [warm, steady(100, 68), cool],
  [warm, reps(2, 20, 82, 5), cool],
  [warm, reps(3, 12, 90, 5), cool],
  [warm, reps(4, 8, 100, 4), cool],
  [warm, reps(5, 4, 115, 4), cool],
];

export const variedTemplates: WorkoutTemplate[] = workoutTemplates.map((template, index) => ({
  ...template,
  steps: STEPS[index] ?? template.steps,
  description: 'Spokojne wejście, praca w zadanej strefie i schłodzenie. Buduje wytrzymałość i równe tempo.',
}));

export const scenarioNoStart: LoadScenario = {
  from: PLAN_FROM,
  to: PLAN_TO,
  availability: 'UNKNOWN',
  assumptions: ['Brak bieżących CTL/ATL; scenariusz nie został policzony od sztucznego zera.'],
  points: [],
};

function planned(date: string, name: string, tss: number, minutes: number): TrainingPlan {
  return {
    id: `return-${date}`, date, plannedType: 'ENDURANCE', plannedTss: tss, plannedDurationMin: minutes, plannedDescription: null,
    actualActivityId: null, compliancePct: null, programId: null, workoutTemplateId: null, workoutTemplateName: name,
    targetPowerLowW: null, targetPowerHighW: null, status: 'PLANNED', notes: null,
  };
}

/** A gentle comeback plan over the scenario range: three short rides a week. */
export function comebackDays(): CalendarDay[] {
  const days: CalendarDay[] = [];
  for (let date = new Date(`${PLAN_FROM}T12:00:00Z`); date.toISOString().slice(0, 10) <= PLAN_TO; date.setUTCDate(date.getUTCDate() + 1)) {
    const iso = date.toISOString().slice(0, 10);
    const weekday = date.getUTCDay();
    const session = weekday === 2 ? planned(iso, 'Endurance 60 min', 45, 60) : weekday === 4 ? planned(iso, 'Tempo 2×10', 55, 60)
      : weekday === 6 ? planned(iso, 'Endurance 90 min', 70, 90) : null;
    days.push({ date: iso, planned: session, actual: null, compliance: null });
  }
  return days;
}

/** Every Plan tab seeded, with varied library profiles. */
export function planRedesignQueries(): Array<[readonly unknown[], unknown]> {
  return planQueries().map(([key, value]) => [key, key[0] === 'workout-templates' ? variedTemplates : value]);
}

/** Long break: the scenario has no start point; the calendar for the range carries the comeback plan. */
export function planNoStartQueries(): Array<[readonly unknown[], unknown]> {
  return [
    [['v2', 'planning', 'load-scenario', PLAN_FROM, PLAN_TO], scenarioNoStart],
    [['training-calendar', PLAN_FROM, PLAN_TO], comebackDays()],
  ];
}

/** New user: nothing planned, empty library. */
export function planEmptyQueries(): Array<[readonly unknown[], unknown]> {
  const month = calendarMonth();
  return [
    [['training-calendar', month.from, month.to], []],
    [['workout-templates', undefined], []],
  ];
}
