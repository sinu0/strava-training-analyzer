import { describe, expect, it } from 'vitest';

import type { CalendarActivity, CalendarDay, TrainingPlan } from '@/types/training';

import { buildCalendarModel, dayState, loadWindow, monthRange } from '../calendarModel';
import { planMessages } from '../messages';

const TODAY = '2026-11-11'; // a Wednesday

const plan = (date: string, overrides: Partial<TrainingPlan> = {}): TrainingPlan => ({
  id: `plan-${date}`, date, plannedType: 'ENDURANCE', plannedTss: 60, plannedDurationMin: 90, plannedDescription: null,
  actualActivityId: null, compliancePct: null, programId: null, workoutTemplateId: null, workoutTemplateName: 'Endurance',
  targetPowerLowW: null, targetPowerHighW: null, status: 'PLANNED', notes: null, ...overrides,
});
const ride = (date: string, tss = 50): CalendarActivity => ({ id: `ride-${date}`, name: 'Poranna jazda', sportType: 'Ride', durationMin: 60, distanceKm: 30, tss });
const day = (date: string, planned: TrainingPlan | null, actual: CalendarActivity | null = null, extra: Partial<CalendarDay> = {}): CalendarDay =>
  ({ date, planned, actual, compliance: null, ...extra });

const base = { month: '2026-11-01', selected: TODAY, today: TODAY, t: planMessages.t, locale: 'pl-PL' };

describe('dayState', () => {
  it('missed = past + a PLANNED session + no ride; rest = nothing planned', () => {
    expect(dayState(day('2026-11-10', plan('2026-11-10')), '2026-11-10', TODAY)).toBe('missed');
    expect(dayState(day('2026-11-10', plan('2026-11-10'), ride('2026-11-10')), '2026-11-10', TODAY)).toBe('done');
    expect(dayState(day('2026-11-10', plan('2026-11-10', { status: 'COMPLETED' })), '2026-11-10', TODAY)).toBe('done');
    expect(dayState(day(TODAY, plan(TODAY)), TODAY, TODAY)).toBe('planned');
    expect(dayState(day('2026-11-12', plan('2026-11-12')), '2026-11-12', TODAY)).toBe('planned');
    expect(dayState(day('2026-11-09', null), '2026-11-09', TODAY)).toBe('rest');
    expect(dayState(undefined, '2026-11-20', TODAY)).toBe('rest');
    expect(dayState(day('2026-11-08', null, ride('2026-11-08')), '2026-11-08', TODAY)).toBe('done');
  });
});

describe('ranges', () => {
  it('covers the month grid and the six weeks of load around today', () => {
    expect(monthRange('2026-11-01')).toEqual({ from: '2026-10-26', to: '2026-12-06' });
    expect(loadWindow(TODAY)).toEqual({ from: '2026-10-05', to: '2026-11-29' });
  });
});

describe('buildCalendarModel', () => {
  const days = [
    day('2026-11-02', plan('2026-11-02', { plannedTss: 80 }), ride('2026-11-02', 70)),
    day('2026-11-03', plan('2026-11-03', { plannedTss: 80 }), ride('2026-11-03', 70)),
    day('2026-11-09', plan('2026-11-09', { plannedTss: 70 }), ride('2026-11-09', 90)),
    day('2026-11-10', plan('2026-11-10', { plannedTss: 40, workoutTemplateName: 'Sweet Spot', plannedType: 'SWEET_SPOT' })),
    day(TODAY, plan(TODAY, { plannedTss: 18, plannedDurationMin: 45, workoutTemplateName: 'Regeneracja', plannedType: 'RECOVERY',
      plannedDescription: 'Bardzo spokojna jazda.' }), null, { projection: { plannedTss: 18, projectedCtl: 60, projectedAtl: 62, projectedTsb: -2, projectedReadiness: 70, dayType: 'EASY', dayLabel: '', taperDay: false } }),
    day('2026-11-13', plan('2026-11-13', { plannedTss: 95, workoutTemplateName: 'VO2max 5×3', plannedType: 'VO2MAX' })),
    day('2026-11-18', plan('2026-11-18', { plannedTss: 85, workoutTemplateName: 'Próg 3×12', plannedType: 'THRESHOLD' })),
  ];
  const model = buildCalendarModel({ ...base, days, season: { goal: 'Rozwój FTP', deadline: '2026-12-20' } });

  it('lays the month out Monday-first with day states, today and the selection', () => {
    expect(model.monthLabel).toBe('Listopad 2026');
    expect(model.weeks).toHaveLength(6);
    const cells = model.weeks.flat();
    expect(cells[0]).toMatchObject({ date: '2026-10-26', day: 26, outside: true, state: 'none' });
    expect(cells.find((c) => c.date === '2026-11-10')).toMatchObject({ state: 'missed', outside: false });
    expect(cells.find((c) => c.date === '2026-11-09')).toMatchObject({ state: 'done' });
    expect(cells.find((c) => c.date === TODAY)).toMatchObject({ state: 'planned', today: true, selected: true });
    expect(cells.find((c) => c.date === '2026-11-12')).toMatchObject({ state: 'rest' });
    expect(cells.find((c) => c.date === TODAY)?.ariaLabel).toMatch(/^11 listopada 2026: Regeneracja/);
  });

  it('weighs the week by rides behind today and by the plan ahead', () => {
    // this week: 90 ridden (Mon) + 0 missed (Tue) + 18 today + 95 Fri = 203; last week 70 + 70 = 140
    expect(model.load.value).toBe('203');
    expect(model.load.delta).toEqual({ text: '+45%', tone: 'primary' });
    expect(model.load.bars).toHaveLength(6);
    expect(model.load.bars.map((b) => b.value).slice(-2)).toEqual([140, 203]);
    expect(model.load.bars[5]).toMatchObject({ label: '9 lis', current: true });
    expect(model.season).toEqual({ title: 'Rozwój FTP', detail: '6 tyg. do 20.12.2026' });
  });

  it('marks a week holding a ride without TSS as a lower bound and drops the trend', () => {
    const gappy = buildCalendarModel({ ...base, days: [...days, day('2026-11-08', null, ride('2026-11-08', null as unknown as number))], season: null });
    expect(gappy.load.value).toBe('203');
    expect(gappy.load.delta).toBeNull();
    expect(gappy.load.ariaLabel).toContain('2 lis ≥140');
    expect(gappy.load.bars.map((bar) => bar.partial)).toEqual([false, false, false, false, true, false]);
  });

  it('lists the selected week day by day', () => {
    expect(model.week.title).toBe('Ten tydzień');
    expect(model.week.range).toMatch(/^9.15 listopada$/);
    expect(model.week).toMatchObject({ tss: '203', km: '30' });
    expect(model.week.rows.map((r) => [r.weekday, r.dateLabel, r.state, r.title])).toEqual([
      ['Pn', '09.11', 'done', 'Endurance'], ['Wt', '10.11', 'missed', 'Sweet Spot'], ['Śr', '11.11', 'planned', 'Regeneracja'],
      ['Cz', '12.11', 'rest', 'Wolne'], ['Pt', '13.11', 'planned', 'VO2max 5×3'], ['So', '14.11', 'rest', 'Wolne'], ['Nd', '15.11', 'rest', 'Wolne'],
    ]);
    expect(model.week.rows[2]).toMatchObject({ meta: '45 min · 18 TSS', selected: true, done: false });
    expect(model.week.rows[0]?.done).toBe(true);
  });

  it('details the selected day with its figures and the mark-as-done target', () => {
    expect(model.day).toMatchObject({
      dateLabel: 'Środa, 11 listopada', title: 'Regeneracja', status: { label: 'Zaplanowana', tone: 'info' },
      summary: '45 min · Regeneracja', description: 'Bardzo spokojna jazda.', completeId: `plan-${TODAY}`,
    });
    expect(model.day.figures.map((f) => [f.label, f.value])).toEqual([['Czas', '0:45 h'], ['TSS', '18'], ['Prognoza TSB', '−2']]);

    const missed = buildCalendarModel({ ...base, days, selected: '2026-11-10' }).day;
    expect(missed.status).toEqual({ label: 'Pominięta', tone: 'error' });
    const rest = buildCalendarModel({ ...base, days, selected: '2026-11-12' }).day;
    expect(rest).toMatchObject({ title: 'Dzień bez planu', status: null, completeId: null, figures: [] });
  });

  it('draws six weeks of rolling load with today marked, and sums the next two weeks', () => {
    expect(model.rhythm.values).toHaveLength(42);
    expect(model.rhythm.marker).toBe(30);
    expect(model.rhythm.ticks.map((tick) => tick.label)).toEqual(['12 paź', '19 paź', '26 paź', '2 lis', '9 lis', '16 lis']);
    expect(model.rhythm.current).toBe(4);
    // 11.11–24.11: 18 + 95 + 85 planned, two quality sessions, 11 days with nothing planned
    expect(model.ahead.map((fact) => [fact.key, fact.title, fact.detail])).toEqual([
      ['load', '198 TSS w planie', '3 sesje'],
      ['quality', '2 sesje jakościowe', 'VO2max, Próg'],
      ['rest', '11 dni wolnych', ''],
    ]);
  });
});

describe('unknown ride values in the week summary', () => {
  const noTss = (date: string): CalendarActivity => ({ ...ride(date), tss: null, distanceKm: null });
  const week = (days: CalendarDay[]) => buildCalendarModel({ ...base, selected: '2026-11-09', days }).week;

  it('shows a dash when no ride of the week has TSS or distance', () => {
    const w = week([day('2026-11-09', null, noTss('2026-11-09'))]);
    expect(w).toMatchObject({ tss: '—', km: '—', done: null });
  });

  it('marks the week TSS as a lower bound when some rides lack it', () => {
    const w = week([day('2026-11-09', null, ride('2026-11-09', 90)), day('2026-11-10', null, noTss('2026-11-10'))]);
    expect(w.tss).toBe('≥90');
    expect(w.km).toBe('30');
    expect(w.done).toBeNull();
  });

  it('counts a plan ridden on the next day once, on the day it was ridden', () => {
    // Monday's plan ridden on Tuesday: the backend sends Monday an empty ride list and the Tuesday ride as its actual
    const tuesdayRide = ride('2026-11-10', 60);
    const days = [
      day('2026-11-09', { ...plan('2026-11-09'), status: 'COMPLETED' }, tuesdayRide, { activities: [] }),
      day('2026-11-10', null, tuesdayRide, { activities: [tuesdayRide] }),
    ];
    const model = buildCalendarModel({ ...base, selected: '2026-11-09', days });
    expect(model.week.tss).toBe('60');
    expect(model.day.rows.some((row) => row.value === '60 TSS')).toBe(true);
  });

  it('hatches the rhythm days whose 7-day window holds a ride without TSS', () => {
    // band starts 12.10; a ride without TSS on 9.11 (index 28) affects 9.11–15.11 (indexes 28–34)
    const rhythm = buildCalendarModel({ ...base, selected: '2026-11-09', days: [day('2026-11-09', null, noTss('2026-11-09'))] }).rhythm;
    expect(rhythm.partial.flatMap((value, index) => (value ? [index] : []))).toEqual([28, 29, 30, 31, 32, 33, 34]);
    expect(rhythm.ariaLabel).toContain('zakreskowane');
    expect(buildCalendarModel({ ...base, selected: '2026-11-09', days: [day('2026-11-09', null, ride('2026-11-09', 90))] }).rhythm.partial.some(Boolean)).toBe(false);
  });

  it('says only the time on a day whose ride has no TSS, not "0 TSS"', () => {
    const w = week([day('2026-11-09', null, noTss('2026-11-09'))]);
    const row = w.rows.find((r) => r.date === '2026-11-09');
    expect(row?.meta).toMatch(/^\d+ min$/);
  });
});
