import { describe, expect, it } from 'vitest';

import { hrModeSummary, type HrModeSample } from '../hrModeSummary';

const ride = (seconds: number, at: (sec: number) => Partial<HrModeSample>): HrModeSample[] =>
  Array.from({ length: seconds }, (_, sec) => ({ bpm: 130, watts: 150, targetBpm: 130, ...at(sec) }));

describe('hrModeSummary', () => {
  it('needs ten minutes of heart-rate mode', () => {
    expect(hrModeSummary(ride(599, () => ({})))).toBeNull();
  });

  it('scores time on target after the settling minutes and the power drift between halves', () => {
    // 5 min settling (ignored), then 20 min: pulse off by 5 bpm for 4 min, power 160 W then 152 W
    const samples = ride(25 * 60, (sec) => ({
      bpm: sec < 300 ? 100 : sec < 540 ? 135 : 130,
      watts: sec < 300 ? 120 : sec < 900 ? 160 : 152,
    }));
    expect(hrModeSummary(samples)).toEqual({ minutes: 25, inTargetPct: 80, avgBpm: 131, firstHalfWatts: 160, secondHalfWatts: 152, driftPct: -5 });
  });

  it('leaves pulse figures out when the strap sent nothing', () => {
    expect(hrModeSummary(ride(15 * 60, () => ({ bpm: null })))).toMatchObject({ inTargetPct: null, avgBpm: null, driftPct: 0 });
  });
});
