import { stepsToSegments } from '@/components/training/workoutChartUtils';
import type { CalendarDay, TrainingPlan, WorkoutStep } from '@/types/training';
import { getZoneForPower } from '@/types/training';
import type { PowerProfileSegment, PowerZone } from '@/ui';

import type { LoadScenario } from './useLoadScenario';

/** Workout steps → `PowerProfileThumb` segments (level = % FTP, zone from the step's mean power). */
export function toProfileSegments(steps: WorkoutStep[]): PowerProfileSegment[] {
  return stepsToSegments(steps)
    .filter(segment => segment.endSec > segment.startSec)
    .map(segment => {
      const pct = (segment.powerLow + segment.powerHigh) / 2;
      return { durationSec: segment.endSec - segment.startSec, level: pct, zone: getZoneForPower(pct) as PowerZone };
    });
}

/** Every plan on a day: the multi-session list when present, otherwise the single plan. */
export function dayPlans(day: CalendarDay | null | undefined): TrainingPlan[] {
  return day?.sessions?.map(session => session.planned) ?? (day?.planned ? [day.planned] : []);
}

export function plannedTss(day: CalendarDay | null | undefined): number {
  return dayPlans(day).reduce((sum, plan) => sum + (plan.plannedTss ?? 0), 0);
}

export function plannedMinutes(day: CalendarDay | null | undefined): number {
  return dayPlans(day).reduce((sum, plan) => sum + (plan.plannedDurationMin ?? 0), 0);
}

function addDays(date: string, days: number): string {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** Monday-first week (7 ISO dates) that contains `date`. */
export function weekOf(date: string): string[] {
  const weekday = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
  const monday = addDays(date, -weekday);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Same deterministic model as the backend `LoadScenarioService` (CTL τ=42, ATL τ=7, days without a plan = 0),
 * started from a chosen point instead of yesterday's PMC — for a user with no CTL/ATL after a long break.
 */
export function simulateLoad(from: string, to: string, start: { ctl: number; atl: number }, tssByDate: Map<string, number>): LoadScenario['points'] {
  const points: LoadScenario['points'] = [];
  let { ctl, atl } = start;
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const tss = tssByDate.get(date) ?? 0;
    ctl += (tss - ctl) / 42;
    atl += (tss - atl) / 7;
    points.push({ date, plannedTss: tss, ctl: round(ctl), atl: round(atl), form: round(ctl - atl) });
  }
  return points;
}

export interface ScenarioWeek {
  from: string;
  to: string;
  tss: number;
  ctl: number;
  atl: number;
  form: number;
}

/** Scenario points in 7-day chunks from the start date; values are the chunk's last day. */
export function scenarioWeeks(points: LoadScenario['points']): ScenarioWeek[] {
  const weeks: ScenarioWeek[] = [];
  for (let index = 0; index < points.length; index += 7) {
    const chunk = points.slice(index, index + 7);
    const last = chunk[chunk.length - 1]!;
    weeks.push({
      from: chunk[0]!.date, to: last.date, tss: Math.round(chunk.reduce((sum, point) => sum + point.plannedTss, 0)),
      ctl: last.ctl, atl: last.atl, form: last.form,
    });
  }
  return weeks;
}

export type ScenarioVerdict = 'overload' | 'building' | 'detraining' | 'steady';

/** Headline for a scenario: deep fatigue first, then the CTL direction. */
export function scenarioVerdict(points: LoadScenario['points'], startCtl: number): ScenarioVerdict {
  const last = points[points.length - 1];
  if (!last) return 'steady';
  if (last.form < -20) return 'overload';
  if (last.ctl - startCtl > 1) return 'building';
  if (last.ctl - startCtl < -1) return 'detraining';
  return 'steady';
}
