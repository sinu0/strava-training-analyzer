import { describe, expect, it } from 'vitest';

import type { CalendarDay } from '@/types/training';

import { buildDecisionScenarios } from '../CalendarDayDialog';

const day = (projectedReadiness?: number) => ({
  date: '2026-11-12', planned: null, actual: null, compliance: null,
  projection: { plannedTss: 50, projectedCtl: 60, projectedAtl: 60, projectedTsb: 0, projectedReadiness, dayType: 'EASY', dayLabel: '', taperDay: false },
}) as CalendarDay;

describe('buildDecisionScenarios', () => {
  it('builds no scenarios without a projected readiness', () => {
    expect(buildDecisionScenarios(day(undefined))).toEqual([]);
  });

  it('builds four scenarios from a known readiness', () => {
    expect(buildDecisionScenarios(day(70)).map((s) => s.readiness)).toEqual([70, 78, 82, 88]);
  });
});
