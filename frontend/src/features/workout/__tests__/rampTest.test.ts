import { describe, expect, it } from 'vitest';

import type { WorkoutExecution } from '@/types/training';

import { isRampTest, RAMP_TEST_NAMES, rampTestResult, rampTestSteps, withRampFtp } from '../rampTest';

describe('ramp test', () => {
  it('builds one-minute steps from 46 % FTP, +6 % each', () => {
    const steps = rampTestSteps();
    expect(steps[0]).toMatchObject({ durationSec: 60, powerPctFtpLow: 46, powerPctFtpHigh: 46 });
    expect(steps[1]).toMatchObject({ powerPctFtpLow: 52 });
    expect(steps.every((step) => step.durationType === 'TIME' && step.durationSec === 60)).toBe(true);
    expect(steps[steps.length - 1]?.powerPctFtpLow).toBeGreaterThanOrEqual(160);
  });

  it('is recognised by its name in either language', () => {
    expect(isRampTest(RAMP_TEST_NAMES.pl)).toBe(true);
    expect(isRampTest(RAMP_TEST_NAMES.en)).toBe(true);
    expect(isRampTest('Próg 2 × 10 min')).toBe(false);
  });

  it('suggests 75 % of the best one-minute power', () => {
    // 10 min at 50 % of 200 W, then one minute at 150 % (300 W), then a fading 20 s
    const points = [
      ...Array.from({ length: 600 }, (_, sec) => ({ sec, pct: 50 })),
      ...Array.from({ length: 60 }, (_, index) => ({ sec: 600 + index, pct: 150 })),
      ...Array.from({ length: 20 }, (_, index) => ({ sec: 660 + index, pct: 40 })),
    ];
    expect(rampTestResult(points, 200)).toEqual({ bestMinuteWatts: 300, ftpWatts: 225 });
  });

  it('gives no result for a test stopped before it got hard, or without FTP', () => {
    const short = Array.from({ length: 180 }, (_, sec) => ({ sec, pct: 50 }));
    expect(rampTestResult(short, 200)).toBeNull();
    expect(rampTestResult([], 200)).toBeNull();
    expect(rampTestResult([{ sec: 0, pct: 100 }], null)).toBeNull();
  });

  it('does not let a gap (pause) count as part of the best minute', () => {
    const points = [
      ...Array.from({ length: 300 }, (_, sec) => ({ sec, pct: 60 })),
      ...Array.from({ length: 30 }, (_, index) => ({ sec: 300 + index, pct: 140 })),
      // paused for two minutes, then 30 s hard again: not one continuous minute
      ...Array.from({ length: 30 }, (_, index) => ({ sec: 450 + index, pct: 140 })),
    ];
    expect(rampTestResult(points, 200)?.bestMinuteWatts).toBeLessThan(280);
  });
});

describe('ramp test without an FTP', () => {
  it('gets watts to ramp by, other workouts and riders with an FTP stay as they are', () => {
    const ride = { workoutNameSnapshot: RAMP_TEST_NAMES.pl, ftpWatts: null } as WorkoutExecution;
    expect(withRampFtp(ride)?.ftpWatts).toBe(200);
    const known = { ...ride, ftpWatts: 260 };
    expect(withRampFtp(known)).toBe(known);
    const other = { ...ride, workoutNameSnapshot: 'Próg' };
    expect(withRampFtp(other)).toBe(other);
    expect(withRampFtp(null)).toBeNull();
  });
});
