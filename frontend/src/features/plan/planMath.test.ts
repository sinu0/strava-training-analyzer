import { describe, expect, it } from 'vitest';

import type { CalendarDay, TrainingPlan } from '@/types/training';

import { plannedTss, scenarioVerdict, scenarioWeeks, simulateLoad, toProfileSegments, weekOf } from './planMath';

const plan = (id: string, tss: number | null): TrainingPlan => ({
  id, date: '2026-11-11', plannedType: 'ENDURANCE', plannedTss: tss, plannedDurationMin: 60, plannedDescription: null,
  actualActivityId: null, compliancePct: null, programId: null, workoutTemplateId: null, workoutTemplateName: null,
  targetPowerLowW: null, targetPowerHighW: null, status: 'PLANNED', notes: null,
});

describe('planMath', () => {
  it('maps steps to zone-coloured profile segments, expanding intervals', () => {
    const segments = toProfileSegments([
      { type: 'warmup', durationSec: 600, powerPctFtpLow: 50, powerPctFtpHigh: 70 },
      { type: 'interval', repeat: 2, onDurationSec: 300, onPowerPctFtpLow: 105, onPowerPctFtpHigh: 115, offDurationSec: 120, offPowerPctFtpLow: 50, offPowerPctFtpHigh: 50 },
    ]);
    expect(segments).toEqual([
      { durationSec: 600, level: 60, zone: 'Z2' },
      { durationSec: 300, level: 110, zone: 'Z5' },
      { durationSec: 120, level: 50, zone: 'Z1' },
      { durationSec: 300, level: 110, zone: 'Z5' },
      { durationSec: 120, level: 50, zone: 'Z1' },
    ]);
  });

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
    expect(points[0]).toEqual({ date: '2026-11-11', plannedTss: 70, ctl: 1.67, atl: 10, form: -8.33 });
    expect(points[2]!.plannedTss).toBe(0);
    expect(points[2]!.atl).toBeLessThan(points[0]!.atl);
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
