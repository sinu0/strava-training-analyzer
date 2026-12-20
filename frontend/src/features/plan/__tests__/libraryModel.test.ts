import { describe, expect, it } from 'vitest';

import type { WorkoutTemplate } from '@/types/training';

import { buildLibraryModel, NO_FILTERS } from '../libraryModel';
import { planMessages } from '../messages';

const template = (id: string, name: string, category: WorkoutTemplate['category'], minutes: number, tss: number, intensity: number): WorkoutTemplate => ({
  id, name, category, description: `${name} opis`, targetTss: tss, targetDurationMin: minutes, relativeEffort: tss, intensityFactor: intensity,
  steps: [
    { type: 'warmup', durationSec: 900, powerPctFtpLow: 50, powerPctFtpHigh: 60 },
    { type: 'steady', durationSec: (minutes - 15) * 60, powerPctFtpLow: 80, powerPctFtpHigh: 84 },
  ],
  createdBy: 'SYSTEM', createdAt: '2026-01-01T00:00:00Z',
});

const templates = [
  template('t1', 'Tempo 2×20', 'TEMPO', 75, 80, 0.78),
  template('t2', 'Long Ride', 'ENDURANCE', 180, 130, 0.65),
  template('t3', 'Regeneracja', 'RECOVERY', 45, 25, 0.55),
  template('t4', 'Endurance Base', 'ENDURANCE', 90, 65, 0.65),
];
const base = { templates, filters: NO_FILTERS, selectedId: null, t: planMessages.t, locale: 'pl-PL' };

describe('buildLibraryModel', () => {
  it('counts the library and lists the types that have sessions', () => {
    const model = buildLibraryModel(base);
    expect(model.total).toEqual({ value: '4', unit: 'sesje' });
    expect(model.types).toEqual({ value: '3', unit: 'typy' });
    expect(model.categories.map((c) => [c.value, c.label, c.count])).toEqual([
      ['', 'Wszystkie', 4], ['RECOVERY', 'Regeneracja', 1], ['ENDURANCE', 'Wytrzymałość', 2], ['TEMPO', 'Tempo', 1],
    ]);
  });

  it('formats rows and details the first match when nothing is picked', () => {
    const model = buildLibraryModel(base);
    expect(model.rows[0]).toMatchObject({ id: 't1', name: 'Tempo 2×20', category: 'Tempo', duration: '75 min', tss: '80 TSS', intensity: '0,78 IF', selected: true });
    expect(model.rows[0]?.profile).toHaveLength(2);
    expect(model.selected).toMatchObject({ id: 't1', category: 'Tempo', intensity: 'Średnia intensywność', description: 'Tempo 2×20 opis' });
    expect(model.selected?.figures.map((f) => [f.value, f.unit, f.label])).toEqual([['75', 'min', 'Czas trwania'], ['80', 'TSS', 'Obciążenie'], ['0,78', 'IF', 'Intensywność']]);
    expect(model.selected?.ticks.map((tick) => tick.label)).toEqual(['0:00', '0:15', '0:30', '0:45', '1:00', '1:15']);
  });

  it('filters by type, search and bands, sorts, and keeps the picked session', () => {
    expect(buildLibraryModel({ ...base, filters: { ...NO_FILTERS, category: 'ENDURANCE' } }).rows.map((r) => r.id)).toEqual(['t2', 't4']);
    expect(buildLibraryModel({ ...base, filters: { ...NO_FILTERS, query: 'regen' } }).rows.map((r) => r.id)).toEqual(['t3']);
    expect(buildLibraryModel({ ...base, filters: { ...NO_FILTERS, duration: 'mid' } }).rows.map((r) => r.id)).toEqual(['t1', 't4']);
    expect(buildLibraryModel({ ...base, filters: { ...NO_FILTERS, tss: 'high' } }).rows.map((r) => r.id)).toEqual(['t2']);
    expect(buildLibraryModel({ ...base, filters: { ...NO_FILTERS, intensity: 'low' } }).rows.map((r) => r.id)).toEqual(['t2', 't3', 't4']);
    expect(buildLibraryModel({ ...base, filters: { ...NO_FILTERS, sort: 'tss' } }).rows.map((r) => r.id)).toEqual(['t2', 't1', 't4', 't3']);
    const picked = buildLibraryModel({ ...base, selectedId: 't4' });
    expect(picked.selected?.id).toBe('t4');
    expect(picked.rows.filter((r) => r.selected).map((r) => r.id)).toEqual(['t4']);
    expect(picked.filtered).toBe(false);

    const none = buildLibraryModel({ ...base, filters: { ...NO_FILTERS, query: 'zzz' } });
    expect(none).toMatchObject({ rows: [], selected: null, filtered: true });
  });
});
