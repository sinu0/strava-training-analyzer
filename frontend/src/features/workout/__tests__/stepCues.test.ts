import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { WorkoutExecution } from '@/types/training';

import { countdownBeat, useStepCues } from '../stepCues';

const ride = (stepIndex: number, stepElapsedMs: number, status: WorkoutExecution['status'] = 'RUNNING') => ({
  status, currentStepIndex: stepIndex, stepElapsedMs,
  stepsSnapshot: [{ type: 'steady', durationSec: 60 }, { type: 'freeRide', durationType: 'OPEN' }],
} as unknown as WorkoutExecution);

describe('countdownBeat', () => {
  it('counts 3-2-1 in the last seconds of a timed step only', () => {
    expect(countdownBeat(ride(0, 56_000))).toBeNull();
    expect(countdownBeat(ride(0, 57_000))).toBe(3);
    expect(countdownBeat(ride(0, 58_100))).toBe(2);
    expect(countdownBeat(ride(0, 59_900))).toBe(1);
    expect(countdownBeat(ride(0, 58_000, 'PAUSED'))).toBeNull();
    expect(countdownBeat(ride(1, 600_000))).toBeNull();
  });
});

describe('useStepCues', () => {
  const tones: number[] = [];
  const created = vi.fn();
  class FakeAudioContext {
    state = 'running';
    currentTime = 0;
    destination = {};
    constructor() { created(); }
    resume = vi.fn(async () => undefined);
    createOscillator() {
      const oscillator = { frequency: { value: 0 }, connect: (node: unknown) => node, start: () => tones.push(oscillator.frequency.value), stop: vi.fn() };
      return oscillator;
    }
    createGain() { return { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: (node: unknown) => node }; }
  }

  beforeEach(() => {
    tones.length = 0;
    created.mockClear();
    vi.stubGlobal('AudioContext', FakeAudioContext);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('beeps 3-2-1 once each, then a higher tone on the new step, from one shared audio context', () => {
    const { rerender } = renderHook(({ execution, volume }) => useStepCues(execution, volume), {
      initialProps: { execution: ride(0, 50_000), volume: 0.6 },
    });
    for (const elapsed of [57_000, 57_250, 58_000, 59_000, 59_500]) rerender({ execution: ride(0, elapsed), volume: 0.6 });
    rerender({ execution: ride(1, 0), volume: 0.6 });

    expect(tones).toHaveLength(4);
    expect(new Set(tones.slice(0, 3)).size).toBe(1);
    expect(tones[3]).toBeGreaterThan(tones[0] ?? 0);
    expect(created).toHaveBeenCalledTimes(1);
  });

  it('stays silent at volume 0', () => {
    const { rerender } = renderHook(({ execution }) => useStepCues(execution, 0), { initialProps: { execution: ride(0, 50_000) } });
    rerender({ execution: ride(0, 57_500) });
    rerender({ execution: ride(1, 0) });
    expect(tones).toHaveLength(0);
  });
});
