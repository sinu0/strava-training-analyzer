import type { CalendarDay, TrainingPlan } from '@/types/training';
import { localDate, parseLocalDate } from '@/utils/localDate';

import type { LoadScenario } from './useLoadScenario';

/** Every plan on a day: the multi-session list when present, otherwise the single plan. */
export function dayPlans(day: CalendarDay | null | undefined): TrainingPlan[] {
  return day?.sessions?.map(session => session.planned) ?? (day?.planned ? [day.planned] : []);
}

/** A skipped plan adds no load (as the backend scenario). */
export function plannedTss(day: CalendarDay | null | undefined): number {
  return dayPlans(day).filter((plan) => plan.status !== 'SKIPPED').reduce((sum, plan) => sum + (plan.plannedTss ?? 0), 0);
}

export function plannedMinutes(day: CalendarDay | null | undefined): number {
  return dayPlans(day).reduce((sum, plan) => sum + (plan.plannedDurationMin ?? 0), 0);
}

export function addDays(date: string, days: number): string {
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
    const form = ctl - atl; // start of the day, as the backend and the PMC: the day's load shows tomorrow
    ctl += (tss - ctl) / 42;
    atl += (tss - atl) / 7;
    points.push({ date, plannedTss: tss, ctl: round(ctl), atl: round(atl), form: round(form) });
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

// `formatRange` is ES2021 (every supported browser has it); the project's TS lib is ES2020
type RangeFormat = Intl.DateTimeFormat & { formatRange(start: Date, end: Date): string };

/** "9–15 listopada" / "30 lis – 6 gru": two local dates as one range in the locale's style. */
export function formatDateRange(locale: string, from: string, to: string, month: 'long' | 'short'): string {
  return (new Intl.DateTimeFormat(locale, { day: 'numeric', month }) as RangeFormat).formatRange(parseLocalDate(from), parseLocalDate(to));
}

/** Calendar month moved by `step`: its first day and the day to select (today inside the current month, else the 1st). */
export function shiftMonth(month: string, step: -1 | 1, today: string): { month: string; selected: string } {
  const next = parseLocalDate(month);
  next.setMonth(next.getMonth() + step);
  const first = localDate(next).slice(0, 8) + '01';
  return { month: first, selected: today.slice(0, 7) === first.slice(0, 7) ? today : first };
}

/** "09.11.2026": a local date in numeric day-month-year form. */
export function numericDate(date: string, locale: string): string {
  return parseLocalDate(date).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** A calendar date shown as the UTC day it names (no timezone shift). */
export function utcDayLabel(value: string, locale: string): string {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC' });
}

/** The loaded day, or an empty one when nothing is planned or done on `date`. */
export function dayOrEmpty(days: CalendarDay[], date: string): CalendarDay {
  return days.find((day) => day.date === date) ?? { date, planned: null, actual: null, compliance: null };
}

/** Scenario simulated in the browser from a typed start CTL over the planned days of the range. */
export function estimatedScenario(from: string, to: string, startCtl: number, days: CalendarDay[], assumptions: string[]): { scenario: LoadScenario; startCtl: number } {
  const tss = new Map(days.map((day) => [day.date, plannedTss(day)]));
  return { startCtl, scenario: { from, to, availability: 'AVAILABLE', assumptions, points: simulateLoad(from, to, { ctl: startCtl, atl: startCtl }, tss) } };
}
