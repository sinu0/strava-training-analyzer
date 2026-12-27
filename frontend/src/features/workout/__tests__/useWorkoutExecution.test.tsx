import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { WorkoutExecution } from '@/types/training';

import { useWorkoutExecution } from '../useWorkoutExecution';

const store = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), lock: vi.fn(), clear: vi.fn() }));
const api = vi.hoisted(() => ({ active: vi.fn(), get: vi.fn(), send: vi.fn(), flush: vi.fn(), claim: vi.fn() }));

vi.mock('../offlineStore', () => ({ loadActiveExecution: store.load, saveActiveExecution: store.save, acquireExecutionLock: store.lock, clearActiveExecution: store.clear }));
vi.mock('../workoutApi', () => ({
  getActiveExecution: api.active, getExecution: api.get, sendExecutionMutation: api.send, flushWorkoutQueue: api.flush, claimExecution: api.claim,
}));

const running = {
  id: 'execution-1', status: 'RUNNING', stepsSnapshot: [{ type: 'steady', name: 'a', durationSec: 600, powerPctFtpLow: 90, powerPctFtpHigh: 90 }],
  currentStepIndex: 0, workoutElapsedMs: 0, stepElapsedMs: 0, runningSince: new Date().toISOString(), intensityAdjustmentPct: 0,
  skippedStepIndexes: [], repeatedStepIndexes: [], finishedAt: null,
} as unknown as WorkoutExecution;

describe('useWorkoutExecution', () => {
  beforeEach(() => {
    store.load.mockResolvedValue(running);
    store.lock.mockReturnValue(() => undefined);
    api.flush.mockResolvedValue(undefined);
    api.active.mockResolvedValue(running);
    api.claim.mockResolvedValue(running);
  });
  afterEach(() => { vi.clearAllMocks(); Reflect.deleteProperty(navigator, 'wakeLock'); });

  it('releases a wake lock that resolves after the hook unmounted', async () => {
    let grant: (sentinel: { release: () => Promise<void> }) => void = () => undefined;
    const release = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: () => new Promise((resolve) => { grant = resolve; }) } });
    const { result, unmount } = renderHook(() => useWorkoutExecution('execution-1'));
    await waitFor(() => expect(result.current.execution?.status).toBe('RUNNING'));
    unmount();
    await act(async () => { grant({ release }); });
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('lets go of the workout when another device holds it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { result } = renderHook(() => useWorkoutExecution('execution-1'));
      await waitFor(() => expect(result.current.execution?.status).toBe('RUNNING'));
      expect(result.current.takenBy).toBeNull();
      api.claim.mockResolvedValue({ ...running, deviceId: 'phone', deviceName: 'Android · Chrome' });
      await act(async () => { await vi.advanceTimersByTimeAsync(5_000); });
      expect(result.current.takenBy?.deviceName).toBe('Android · Chrome');
      expect(result.current.execution).toBeNull();
      expect(store.clear).toHaveBeenCalled();
      // the clock that ran here must not end the ride on the other device
      await act(async () => { await vi.advanceTimersByTimeAsync(700_000); });
      expect(api.send).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not take the workout on opening when another device holds it', async () => {
    api.claim.mockResolvedValue({ ...running, deviceId: 'phone', deviceName: null });
    const { result } = renderHook(() => useWorkoutExecution('execution-1'));
    await waitFor(() => expect(result.current.takenBy?.deviceId).toBe('phone'));
    expect(api.claim).toHaveBeenCalledWith('execution-1');
    expect(result.current.execution).toBeNull();
  });

  it('keeps riding when the server does not answer the heartbeat, and stops when the workout was ended elsewhere', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { result } = renderHook(() => useWorkoutExecution('execution-1'));
      await waitFor(() => expect(result.current.execution?.status).toBe('RUNNING'));
      api.claim.mockRejectedValue(new Error('offline'));
      await act(async () => { await vi.advanceTimersByTimeAsync(5_000); });
      expect(result.current.execution?.status).toBe('RUNNING');
      api.claim.mockResolvedValue({ ...running, status: 'ABORTED', finishedAt: new Date().toISOString() });
      await act(async () => { await vi.advanceTimersByTimeAsync(5_000); });
      expect(result.current.execution?.status).toBe('ABORTED');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps saving on until the last queued action is done', async () => {
    const done: Array<() => void> = [];
    api.send.mockImplementation(() => new Promise((resolve) => { done.push(() => resolve(undefined)); }));
    const { result } = renderHook(() => useWorkoutExecution('execution-1'));
    await waitFor(() => expect(result.current.execution?.status).toBe('RUNNING'));
    act(() => { result.current.sendAction('PAUSE'); });
    act(() => { result.current.sendAction('RESUME'); });
    expect(result.current.saving).toBe(true);
    await waitFor(() => expect(done).toHaveLength(1));
    await act(async () => { done[0]?.(); });
    expect(result.current.saving).toBe(true);
    await waitFor(() => expect(done).toHaveLength(2));
    await act(async () => { done[1]?.(); });
    await waitFor(() => expect(result.current.saving).toBe(false));
  });
});
