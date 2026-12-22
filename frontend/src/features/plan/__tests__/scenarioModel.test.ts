import { describe, expect, it } from 'vitest';

import { planMessages } from '../messages';
import { addDays } from '../planMath';
import { buildScenarioModel, rangePreset, presetEnd } from '../scenarioModel';

import type { LoadScenario } from '../useLoadScenario';

const TSS = [0, 80, 0, 90, 0, 100, 40];
const points: LoadScenario['points'] = Array.from({ length: 14 }, (_, i) => {
  const ctl = 60 + i * 0.5;
  const atl = i < 7 ? 60 + i * 3 : 78 - (i - 7) * 4;
  return { date: addDays('2026-11-11', i), plannedTss: TSS[i % 7]!, ctl, atl, form: ctl - atl };
});
const scenario: LoadScenario = { from: '2026-11-11', to: '2026-11-24', availability: 'AVAILABLE', assumptions: ['Dni bez planu = 0 TSS.'], points };
const base = { scenario, t: planMessages.t, locale: 'pl-PL' };

describe('buildScenarioModel', () => {
  it('reads the final CTL/ATL/TSB against the start and names the direction', () => {
    const model = buildScenarioModel(base);
    expect(model.kpis.map((k) => [k.label, k.value, k.delta, k.tone])).toEqual([
      ['CTL (forma)', '67', '+7', 'success'], ['ATL (zmęczenie)', '54', '−6', 'success'], ['TSB (świeżość)', '+13', '+13', 'success'],
    ]);
    expect(model.verdict.title).toBe('Forma rośnie');
    expect(model.verdict.description).toBe('CTL 60 → 67, TSB na końcu +13. To scenariusz matematyczny, nie obietnica wyniku.');
    expect(model.points[0]).toEqual({ label: '11 lis', ctl: 60, atl: 60, form: 0 });
    expect(model.chartLabel).toBe('Scenariusz obciążenia od 11.11.2026 do 24.11.2026. Wartości końcowe: CTL 66,5, ATL 54,0, forma 12,5.');
  });

  it('names no peak week when nothing loads the rider', () => {
    const idle = { ...scenario, points: points.map((point) => ({ ...point, atl: 0.2 })) };
    expect(buildScenarioModel({ ...base, scenario: idle }).conclusions.map((c) => c.text)).toEqual(['Dni bez planu = 0 TSS.']);
  });

  it('splits the range into weeks with daily TSS bars and end-of-week values', () => {
    const { weeks } = buildScenarioModel(base);
    expect(weeks.map((w) => [w.title, w.range, w.ctl, w.atl, w.form, w.formTone, w.highlight])).toEqual([
      ['Tydz. 1', '11–17 lis', '63', '78', '−15', 'error', false],
      ['Tydz. 2', '18–24 lis', '67', '54', '+13', 'success', false],
    ]);
    expect(weeks[0]?.bars.map((bar) => bar.value)).toEqual(TSS);
  });

  it('marks the target day, highlights its week and concludes', () => {
    const model = buildScenarioModel({ ...base, target: '2026-11-20' });
    expect(model.marker).toEqual({ at: '20 lis', label: 'Start 20.11' });
    expect(model.weeks.map((w) => w.highlight)).toEqual([false, true]);
    expect(model.conclusions).toEqual([
      { text: 'Największe obciążenie w tyg. 1 (ATL 78).', tone: 'info' },
      { text: 'Świeżość na starcie 20.11: TSB −6 – dobry poziom na start.', tone: 'success' },
      { text: 'Dni bez planu = 0 TSS.', tone: 'info' },
    ]);
    // a target outside the range is ignored
    expect(buildScenarioModel({ ...base, target: '2027-01-10' }).marker).toBeNull();
  });

  it('starts a browser simulation from the typed CTL', () => {
    const model = buildScenarioModel({ ...base, startCtl: 0 });
    expect(model.kpis.map((k) => k.delta)).toEqual(['+67', '+54', '+13']);
    expect(model.verdict.description).toMatch(/^CTL 0 → 67/);
  });
});

describe('range presets', () => {
  it('maps the URL range to a preset and back', () => {
    expect(presetEnd('2026-11-11', '6w')).toBe('2026-12-22');
    expect(presetEnd('2026-11-11', '3m')).toBe('2027-02-09');
    expect(rangePreset('2026-11-11', '2026-12-22')).toBe('6w');
    expect(rangePreset('2026-11-11', '2027-02-09')).toBe('3m');
    expect(rangePreset('2026-11-11', '2026-12-01')).toBe('custom');
  });
});
