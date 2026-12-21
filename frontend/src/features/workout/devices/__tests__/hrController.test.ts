import { describe, expect, it } from 'vitest';

import { defaultHrTarget, hrOutOfReach, hrPowerBounds, startHrControl, stepHrControl, type HrControlState } from '../hrController';

/** First-order heart: the pulse drifts towards rest + gain × power with time constant tau. */
function ride({ tau, minutes, targetBpm = 130, dropout }: { tau: number; minutes: number; targetBpm?: number; dropout?: [number, number] }) {
  const ftp = 250;
  const bounds = hrPowerBounds(ftp);
  let state: HrControlState = startHrControl(ftp, 0);
  let hr = 75;
  const trace: Array<{ sec: number; hr: number; watts: number }> = [];
  for (let sec = 1; sec <= minutes * 60; sec += 1) {
    hr += (60 + 0.35 * state.watts - hr) / tau;
    const lost = dropout && sec >= dropout[0] && sec < dropout[1];
    state = stepHrControl(state, { nowMs: sec * 1000, bpm: lost ? null : Math.round(hr), targetBpm, bounds });
    trace.push({ sec, hr, watts: state.watts });
  }
  return { trace, bounds };
}

describe('hrController', () => {
  it.each([30, 45, 60])('settles within ±3 bpm and stays in the power bounds (tau %i s)', (tau) => {
    const { trace, bounds } = ride({ tau, minutes: 25 });
    const lastFive = trace.filter((p) => p.sec > 20 * 60);
    expect(lastFive.every((p) => Math.abs(p.hr - 130) <= 3)).toBe(true);
    expect(trace.every((p) => p.watts >= bounds.floor && p.watts <= bounds.ceiling)).toBe(true);
  });

  it('never overshoots the target by more than 5 bpm on the way up', () => {
    const { trace } = ride({ tau: 60, minutes: 25 });
    expect(Math.max(...trace.map((p) => p.hr))).toBeLessThanOrEqual(135);
  });

  it('changes power at most 5 W up per 20 s step', () => {
    const { trace } = ride({ tau: 45, minutes: 10 });
    for (let i = 20; i < trace.length; i += 1) expect(trace[i]!.watts - trace[i - 20]!.watts).toBeLessThanOrEqual(5);
  });

  it('holds the power while the pulse is missing', () => {
    const { trace } = ride({ tau: 45, minutes: 15, dropout: [300, 600] });
    const during = trace.filter((p) => p.sec >= 311 && p.sec < 600).map((p) => p.watts);
    expect(new Set(during).size).toBe(1);
  });

  it('caps the power when the target cannot be reached', () => {
    const { trace, bounds } = ride({ tau: 30, minutes: 25, targetBpm: 170 });
    expect(trace[trace.length - 1]!.watts).toBe(bounds.ceiling);
  });

  it('defaults to mid zone 2 from LTHR', () => {
    expect(defaultHrTarget(171)).toBe(132);
    expect(defaultHrTarget(null)).toBe(130);
  });
});

describe('target out of reach', () => {
  it('reports the ceiling after two minutes pinned there with the pulse still low, and clears when it rises', () => {
    const bounds = hrPowerBounds(250);
    let state = startHrControl(250, 0, bounds.ceiling);
    for (let sec = 0; sec <= 130; sec += 1) state = stepHrControl(state, { nowMs: sec * 1000, bpm: 110, targetBpm: 140, bounds });
    expect(state.watts).toBe(bounds.ceiling);
    expect(hrOutOfReach(state, 130_000)).toBe('ceiling');

    state = stepHrControl(state, { nowMs: 131_000, bpm: 139, targetBpm: 140, bounds });
    expect(hrOutOfReach(state, 131_000)).toBeNull();
  });
});
