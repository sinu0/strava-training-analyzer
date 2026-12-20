import { describe, expect, it } from 'vitest';

import { weightMessages } from '@/features/weight/messages';
import { buildWeightModel } from '@/features/weight/weightModel';
import { emptyWeightOverview, weightOverview } from '@/storybook/fixtures/weightScreens';

const t = weightMessages.t;

describe('buildWeightModel', () => {
  it('maps a rider with a goal: verdict with pace, goal progress, rows, chart goal line, newest measurement first', () => {
    const model = buildWeightModel(weightOverview, t, 'pl-PL');
    const last = weightOverview.history[weightOverview.history.length - 1]!;

    expect(model.verdict).toContain('Do celu 74,0 kg');
    expect(model.verdict).toContain('tempo -0,2 kg na tydzień');
    expect(model.current.value).toBe(new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 1 }).format(Number(last.weightKg)));
    expect(model.goal?.progress?.scale[1]).toBe('74,0 kg');
    expect(model.goal?.weeksRemaining).toBe('16 tyg. pozostało');
    expect(model.chart.goal).toEqual({ value: 74, label: 'Cel: 74.0 kg' });
    expect(model.chart.points).toHaveLength(weightOverview.history.length);
    expect(model.history[0]!.id).toBe(last.id);
    // negative deficit = surplus
    expect(model.rows.find((row) => row.key === 'balance')?.label).toBe('Dzienna nadwyżka');
    expect(model.rows.find((row) => row.key === 'confidence')).toMatchObject({ value: 'wysoki', pill: true });
  });

  it('keeps missing values missing (no zeros) and asks for the first measurement', () => {
    const model = buildWeightModel(emptyWeightOverview, t, 'pl-PL');

    expect(model.verdict).toBe('Dodaj pierwszy pomiar, aby zobaczyć trend i zapotrzebowanie kaloryczne.');
    expect(model.current.value).toBeNull();
    expect(model.goal).toBeNull();
    expect(model.rows.every((row) => row.value == null)).toBe(true);
    expect(model.rows.find((row) => row.key === 'tdee')?.hint).toBe('Dodaj wagę, aby obliczyć zapotrzebowanie');
    expect(model.chart).toEqual({ points: [], goal: null });
  });

  it('reports a reached goal', () => {
    const model = buildWeightModel({ ...weightOverview, currentWeightKg: 74.02 }, t, 'pl-PL');
    expect(model.verdict).toBe('Cel 74,0 kg osiągnięty — utrzymuj wagę.');
  });
});
