import { describe, expect, it } from 'vitest';

import type { WorkoutStep } from '@/types/training';

import { calcTotalSec, scaleToTarget } from '../AddToCalendarDialog';


const steps = [
  { type: 'warmup', durationSec: 600 },
  { type: 'interval', repeat: 4, onDurationSec: 240, offDurationSec: 120 },
  { type: 'cooldown', durationSec: 600 },
] as WorkoutStep[];

describe('scaleToTarget', () => {
  it('scales every step in proportion', () => {
    expect(calcTotalSec(scaleToTarget(steps, 88, 'PROPORTIONAL'))).toBe(88 * 60);
  });

  it('adds intervals without touching warmup and cooldown, towards the target total', () => {
    const scaled = scaleToTarget(steps, 56, 'ADD_INTERVALS'); // 20 min fixed + 36 min of 6-min repeats
    expect(scaled[0]?.durationSec).toBe(600);
    expect(scaled[2]?.durationSec).toBe(600);
    expect(scaled[1]?.repeat).toBe(6);
  });
});
