import { describe, expect, it } from 'vitest';

import type { CalendarDay, TrainingPlan } from '@/types/training';

import { dayOrEmpty, estimatedScenario, numericDate, plannedTss, scenarioVerdict, scenarioWeeks, shiftMonth, simulateLoad, utcDayLabel, weekOf } from './planMath';

const plan = (id: string, tss: number | null): TrainingPlan => ({
  id, date: '2026-11-11', plannedType: 'ENDURANCE', plannedTss: tss, plannedDurationMin: 60, plannedDescription: null,
  actualActivityId: null, compliancePct: null, programId: null, workoutTemplateId: null, workoutTemplateName: null,
  targetPowerLowW: null, targetPowerHighW: null, status: 'PLANNED', notes: null,
});

describe('planMath', () => {
  it('sums planned TSS over all sessions of a day', () => {
    const day: CalendarDay = {
      date: '2026-11-11', planned: plan('a', 40), actual: null, compliance: null,
      sessions: [{ planned: plan('a', 40), actual: null, compliance: null }, { planned: plan('b', 35), actual: null, compliance: null }],
    };
    expect(plannedTss(day)).toBe(75);
    expect(plannedTss({ ...day, sessions: undefined, planned: plan('c', null) })).toBe(0);
  });

  it('builds the Monday-first week around a date', () => {
    expect(weekOf('2026-11-11')).toEqual(['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15']);
  });

  it('simulates CTL/ATL from zero like the backend model', () => {
    const points = simulateLoad('2026-11-11', '2026-11-13', { ctl: 0, atl: 0 }, new Map([['2026-11-11', 70]]));
    expect(points).toHaveLength(3);
    // form is the start of the day (the day's load shows tomorrow), as in the backend scenario
    expect(points[0]).toEqual({ date: '2026-11-11', plannedTss: 70, ctl: 1.67, atl: 10, form: 0 });
    expect(points[1]!.form).toBe(-8.33);
    expect(points[2]!.plannedTss).toBe(0);
    expect(points[2]!.atl).toBeLessThan(points[0]!.atl);
  });

  it('counts no load for a skipped plan', () => {
    const day = { sessions: [{ planned: { plannedTss: 60, status: 'SKIPPED' } }, { planned: { plannedTss: 40, status: 'PLANNED' } }] } as unknown as Parameters<typeof plannedTss>[0];
    expect(plannedTss(day)).toBe(40);
  });

  it('groups points into weeks and picks a verdict', () => {
    const points = simulateLoad('2026-11-11', '2026-11-24', { ctl: 0, atl: 0 }, new Map([['2026-11-12', 80], ['2026-11-20', 90]]));
    const weeks = scenarioWeeks(points);
    expect(weeks.map(week => [week.from, week.to, week.tss])).toEqual([['2026-11-11', '2026-11-17', 80], ['2026-11-18', '2026-11-24', 90]]);
    expect(scenarioVerdict(points, 0)).toBe('building');
    expect(scenarioVerdict(simulateLoad('2026-11-11', '2026-11-24', { ctl: 60, atl: 60 }, new Map()), 60)).toBe('detraining');
    expect(scenarioVerdict([], 0)).toBe('steady');
  });
});

describe('page date helpers', () => {
  it('shifts the calendar month and selects today inside the current month, else the 1st', () => {
    expect(shiftMonth('2026-11-01', 1, '2026-11-11')).toEqual({ month: '2026-12-01', selected: '2026-12-01' });
    expect(shiftMonth('2026-12-01', -1, '2026-11-11')).toEqual({ month: '2026-11-01', selected: '2026-11-11' });
    expect(shiftMonth('2026-01-01', -1, '2026-11-11')).toEqual({ month: '2025-12-01', selected: '2025-12-01' });
  });

  it('formats dates numerically and as a UTC day', () => {
    expect(numericDate('2026-11-09', 'pl-PL')).toBe('09.11.2026');
    expect(utcDayLabel('2026-11-09', 'pl-PL')).toBe('9.11.2026');
  });

  it('opens a day without data as an empty one', () => {
    const day: CalendarDay = { date: '2026-11-09', planned: null, actual: null, compliance: null };
    expect(dayOrEmpty([day], '2026-11-09')).toBe(day);
    expect(dayOrEmpty([day], '2026-11-10')).toEqual({ date: '2026-11-10', planned: null, actual: null, compliance: null });
  });

  it('simulates a scenario from the typed start over the planned days', () => {
    const days: CalendarDay[] = [{ date: '2026-11-02', planned: plan('a', 100), actual: null, compliance: null }];
    const result = estimatedScenario('2026-11-01', '2026-11-03', 40, days, ['x']);
    expect(result.startCtl).toBe(40);
    expect(result.scenario).toMatchObject({ from: '2026-11-01', to: '2026-11-03', availability: 'AVAILABLE', assumptions: ['x'] });
    expect(result.scenario.points).toEqual(simulateLoad('2026-11-01', '2026-11-03', { ctl: 40, atl: 40 }, new Map([['2026-11-02', 100]])));
  });
});
