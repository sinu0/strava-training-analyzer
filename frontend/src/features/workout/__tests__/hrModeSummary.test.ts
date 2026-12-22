import { describe, expect, it } from 'vitest';

import { hrModeSummary, rideControlMode, type HrModeSample } from '../hrModeSummary';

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
    // watts per beat: first half 160 W at mostly 130–135 bpm, second 152 W at 130 bpm
    expect(hrModeSummary(samples)).toMatchObject({ minutes: 25, inTargetPct: 80, avgBpm: 131, firstHalfWatts: 160, secondHalfWatts: 152 });
    expect(hrModeSummary(samples)!.driftPct).toBe(-3.5); // 96000 W / 79200 beats = 1.212 → 152 / 130 = 1.169
  });

  it('reads drift per heartbeat: power pinned at the ceiling while the pulse rises is drift too', () => {
    const samples = ride(30 * 60, (sec) => ({ watts: 200, bpm: sec < 1050 ? 125 : 135 }));
    expect(hrModeSummary(samples)!.driftPct).toBeLessThan(-5);
  });

  it('gives no drift under 20 settled minutes', () => {
    expect(hrModeSummary(ride(15 * 60, () => ({})))!.driftPct).toBeNull();
  });

  it('leaves pulse figures out when the strap sent nothing', () => {
    expect(hrModeSummary(ride(15 * 60, () => ({ bpm: null })))).toMatchObject({ inTargetPct: null, avgBpm: null, driftPct: null });
  });
});

describe('hrModeSummary with settling flags', () => {
  it('leaves re-settling after a break out of time on target', () => {
    // 10 settled minutes on target, a break, then 4 flagged minutes coming back (off target) and 6 on target
    const settled = ride(600, () => ({ settling: false }));
    const back = ride(600, (sec) => (sec < 240 ? { bpm: 115, settling: true } : { settling: false }));
    expect(hrModeSummary([...settled, ...back])!.inTargetPct).toBe(100);
  });
});

describe('rideControlMode', () => {
  it('names the mode without power targets only when such modes covered at least half of the ride', () => {
    expect(rideControlMode(0, 0, 0)).toBeUndefined();
    expect(rideControlMode(60, 60, 3600)).toBeUndefined();
    expect(rideControlMode(1800, 0, 3600)).toBe('hr');
    expect(rideControlMode(0, 3000, 3600)).toBe('route');
    expect(rideControlMode(900, 1000, 3600)).toBe('route');
  });
});
