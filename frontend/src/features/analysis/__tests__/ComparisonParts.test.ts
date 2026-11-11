import { describe, expect, it } from 'vitest';

import { buildConclusions, powerRows } from '../ComparisonParts';
import { analysisPageMessages } from '../messages';

describe('buildConclusions', () => {
  it('derives CTL trend, volume and power takeaways from the data that exists', () => {
    const load = [{ date: '2026-01-01', ctl: 50 }, { date: '2026-01-02', ctl: 55.4 }] as never;
    const power = powerRows({ efforts: { 5: 900, 60: 450 } }, { efforts: { 5: 950, 60: 440 } });
    const out = buildConclusions({ load, timeA: 36_000, timeB: 30_000, power }, analysisPageMessages.t);

    expect(out.map(item => item.key)).toEqual(['ctl', 'volume', 'power']);
    expect(out[0]!.label).toBe('Kondycja (CTL) rośnie');
    expect(out[1]!.label).toContain('Mniej czasu');
    expect(out[2]!.label).toBe('Moc bez wyraźnej zmiany');
    expect(out[2]!.description).toContain('5 s');
  });

  it('skips takeaways without data', () => {
    expect(buildConclusions({ load: [], timeA: 0, timeB: 100, power: powerRows(undefined, undefined) }, analysisPageMessages.t)).toEqual([]);
  });
});
