import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { WorkoutExecution } from '@/types/training';

import {
  PAUSE_AFTER_MS, PEDALLING_MIN_WATTS, RESUME_AFTER_MS, markAutoPaused, pedalClock, usePedalClock, type PedalInput, type PedalTrack,
} from '../pedalClock';

const base: PedalInput = { status: 'RUNNING', autoPaused: false, enabled: true, trainerAttached: true, powerWatts: 180, nowMs: 0 };

/** Feeds the rule a sequence of inputs and returns every action it asked for. */
function run(steps: Array<Partial<PedalInput>>) {
  let track: PedalTrack | null = null;
  let input = base;
  const actions: Array<string | null> = [];
  for (const step of steps) {
    input = { ...input, ...step };
    const result = pedalClock(track, input);
    track = result.track;
    actions.push(result.action);
    if (result.action === 'PAUSE') input = { ...input, status: 'PAUSED', autoPaused: true };
    if (result.action === 'RESUME') input = { ...input, status: 'RUNNING', autoPaused: false };
  }
  return actions;
}

describe('pedalClock', () => {
  it('resumes a start-paused workout once the rider pedals for 3 s', () => {
    expect(run([
      { status: 'PAUSED', autoPaused: true, powerWatts: null, nowMs: 0 },
      { powerWatts: 150, nowMs: 1_000 },
      { nowMs: 1_000 + RESUME_AFTER_MS - 1 },
      { nowMs: 1_000 + RESUME_AFTER_MS },
    ])).toEqual([null, null, null, 'RESUME']);
  });

  it('pauses after 5 s without power and resumes when pedalling returns', () => {
    expect(run([
      { nowMs: 0 },
      { powerWatts: 0, nowMs: 10_000 },
      { nowMs: 10_000 + PAUSE_AFTER_MS - 1 },
      { nowMs: 10_000 + PAUSE_AFTER_MS },
      { powerWatts: 200, nowMs: 20_000 },
      { nowMs: 20_000 + RESUME_AFTER_MS },
    ])).toEqual([null, null, null, 'PAUSE', null, 'RESUME']);
  });

  it('treats a lost link (no power) like stopping', () => {
    expect(run([{ nowMs: 0 }, { powerWatts: null, nowMs: 1_000 }, { nowMs: 1_000 + PAUSE_AFTER_MS }])).toEqual([null, null, 'PAUSE']);
  });

  it('counts residual power below the pedalling threshold as stopped', () => {
    expect(run([{ nowMs: 0 }, { powerWatts: PEDALLING_MIN_WATTS - 1, nowMs: 1_000 }, { nowMs: 1_000 + PAUSE_AFTER_MS }]))
      .toEqual([null, null, 'PAUSE']);
  });

  it('never resumes a pause the rider pressed', () => {
    expect(run([{ status: 'PAUSED', autoPaused: false, powerWatts: 200, nowMs: 0 }, { nowMs: 60_000 }])).toEqual([null, null]);
  });

  it('gives a rider who pressed resume 5 s to start pedalling', () => {
    expect(run([
      { status: 'PAUSED', autoPaused: false, powerWatts: 0, nowMs: 0 },
      { status: 'RUNNING', nowMs: 60_000 },
      { nowMs: 60_000 + PAUSE_AFTER_MS - 1 },
      { nowMs: 60_000 + PAUSE_AFTER_MS },
    ])).toEqual([null, null, null, 'PAUSE']);
  });

  it('does nothing when switched off or without a trainer', () => {
    expect(run([{ enabled: false, powerWatts: 0, nowMs: 0 }, { nowMs: 60_000 }])).toEqual([null, null]);
    expect(run([{ trainerAttached: false, powerWatts: null, nowMs: 0 }, { nowMs: 60_000 }])).toEqual([null, null]);
  });
});

describe('usePedalClock', () => {
  const execution = (status: WorkoutExecution['status']) => ({ id: 'execution-1', status } as WorkoutExecution);

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(0);
  });
  afterEach(() => vi.useRealTimers());

  it('auto-resumes a start-paused ride and keeps a manual pause manual', () => {
    const sendAction = vi.fn();
    markAutoPaused('execution-1');
    const { result, rerender } = renderHook((props: { status: WorkoutExecution['status']; power: number | null }) =>
      usePedalClock(execution(props.status), { powerWatts: props.power, trainerAttached: true, enabled: true, sendAction }),
    { initialProps: { status: 'PAUSED', power: 150 } });
    vi.setSystemTime(RESUME_AFTER_MS);
    rerender({ status: 'PAUSED', power: 150 });
    expect(sendAction).toHaveBeenLastCalledWith('RESUME');

    rerender({ status: 'RUNNING', power: 150 });
    act(() => result.current('PAUSE'));
    expect(sendAction).toHaveBeenLastCalledWith('PAUSE', undefined);
    sendAction.mockClear();
    rerender({ status: 'PAUSED', power: 150 });
    vi.setSystemTime(60_000);
    rerender({ status: 'PAUSED', power: 160 });
    expect(sendAction).not.toHaveBeenCalled();
  });

  it('clears the auto-pause marker when the ride finishes', () => {
    markAutoPaused('execution-1');
    const props = { powerWatts: null, trainerAttached: true, enabled: true, sendAction: vi.fn() };
    const { rerender } = renderHook((p: { status: WorkoutExecution['status'] }) => usePedalClock(execution(p.status), props), { initialProps: { status: 'PAUSED' } });
    expect(localStorage.getItem('workout-auto-paused:execution-1')).toBe('1');
    rerender({ status: 'COMPLETED' });
    expect(localStorage.getItem('workout-auto-paused:execution-1')).toBeNull();
  });
});
