import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { WorkoutExecution } from '@/types/training';

import { stubDevice } from '../testing/stubDevices';
import { useTrainerSession } from '../useTrainerSession';

import type { FitnessDevice } from '../types';

const source = vi.hoisted(() => ({
  kind: 'bluetooth' as const,
  isAvailable: vi.fn(async () => true),
  reconnectKnown: vi.fn(),
  connect: vi.fn(),
  dispose: vi.fn(),
}));
// vi.mock is hoisted above the imports
vi.mock('../deviceSource', () => ({ resolveDeviceSource: () => source }));

const execution = { id: 'execution-1', ftpWatts: 250, status: 'PAUSED', stepsSnapshot: [], currentStepIndex: 0 } as unknown as WorkoutExecution;

describe('useTrainerSession', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    source.reconnectKnown.mockResolvedValue(null);
  });

  it('remembers the control mode for the next ride and ignores a garbled stored value', () => {
    localStorage.setItem('workout-control-mode', JSON.stringify('hr'));
    const { result, unmount } = renderHook(() => useTrainerSession(null, { search: '' }));
    expect(result.current.snapshot.mode).toBe('hr');
    act(() => result.current.setMode('free'));
    expect(JSON.parse(localStorage.getItem('workout-control-mode') ?? 'null')).toBe('free');
    unmount();

    localStorage.setItem('workout-control-mode', JSON.stringify('turbo'));
    expect(renderHook(() => useTrainerSession(null, { search: '' })).result.current.snapshot.mode).toBe('erg');
    localStorage.removeItem('workout-control-mode');
  });

  it('starts a workout with power targets in ERG even after heart-rate rides, until the rider picks HR again', () => {
    localStorage.setItem('workout-control-mode', JSON.stringify('hr'));
    const ramp = { ...execution, stepsSnapshot: [{ type: 'steady', durationSec: 60, powerPctFtpLow: 50, powerPctFtpHigh: 50 }] } as unknown as WorkoutExecution;
    const { result, unmount } = renderHook(() => useTrainerSession(ramp, { search: '' }));
    expect(result.current.snapshot.mode).toBe('erg');
    act(() => result.current.setMode('hr'));
    expect(result.current.snapshot.mode).toBe('hr');
    unmount();
    // a reload in the middle of the ride goes on in the mode it was ridden in
    expect(renderHook(() => useTrainerSession(ramp, { search: '', restoredMode: 'route' })).result.current.snapshot.mode).toBe('route');
    localStorage.removeItem('workout-control-mode');
  });

  it('does not reconnect known devices before the execution is loaded', async () => {
    renderHook(() => useTrainerSession(null, { search: '' }));
    await Promise.resolve();
    expect(source.reconnectKnown).not.toHaveBeenCalled();
  });

  it('frees the trainer when the workout goes to another device, also without an FTP', async () => {
    const trainer = stubDevice('trainer');
    source.reconnectKnown.mockImplementation(async (kind: string) => (kind === 'trainer' ? trainer : null));
    const held = { ...execution, ftpWatts: null } as WorkoutExecution;
    const { result, rerender } = renderHook(({ current }: { current: WorkoutExecution | null }) => useTrainerSession(current, { search: '' }),
      { initialProps: { current: held as WorkoutExecution | null } });
    await waitFor(() => expect(result.current.snapshot.devices.trainer).toBeDefined());
    expect(trainer.disconnect).not.toHaveBeenCalled();
    rerender({ current: null });
    expect(trainer.disconnect).toHaveBeenCalledTimes(1);
    expect(result.current.snapshot.devices.trainer).toBeUndefined();
  });

  it('disconnects a device whose reconnect finished after the player was closed', async () => {
    let finish: (device: FitnessDevice) => void = () => undefined;
    const trainer = stubDevice('trainer');
    source.reconnectKnown.mockImplementation((kind: string) => (kind === 'trainer'
      ? new Promise<FitnessDevice>((resolve) => { finish = resolve; })
      : Promise.resolve(null)));

    const { unmount } = renderHook(() => useTrainerSession(execution, { search: '' }));
    await waitFor(() => expect(source.reconnectKnown).toHaveBeenCalledWith('trainer'));
    unmount();
    finish(trainer);

    await waitFor(() => expect(trainer.disconnect).toHaveBeenCalled());
  });

  describe('with frozen timers (a hidden tab)', () => {
    afterEach(() => vi.useRealTimers());

    it('lets trainer notifications drive the 1 Hz tick and the runner reconcile', async () => {
      // intervals never fire, as in a throttled background tab; promises stay real
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
      vi.setSystemTime(10_000);
      const trainer = stubDevice('trainer', { power: true });
      source.reconnectKnown.mockImplementation(async (kind: string) => (kind === 'trainer' ? trainer : null));
      const onSample = vi.fn();
      const onHeartbeat = vi.fn();
      const running = { ...execution, status: 'RUNNING' } as WorkoutExecution;

      const { result } = renderHook(() => useTrainerSession(running, { search: '', onSample, onHeartbeat }));
      await act(async () => { await Promise.resolve(); }); // reconnectKnown resolves and attaches the trainer
      expect(result.current.snapshot.devices.trainer).toBeDefined();

      vi.setSystemTime(10_600);
      trainer.push({ powerWatts: 200 }, Date.now());
      expect(onSample).not.toHaveBeenCalled();

      vi.setSystemTime(11_000);
      trainer.push({ powerWatts: 205 }, Date.now());
      expect(onSample).toHaveBeenCalledTimes(1);
      expect(onSample).toHaveBeenLastCalledWith(expect.objectContaining({ atMs: 11_000, powerWatts: 203 }));
      expect(onHeartbeat).toHaveBeenCalledTimes(1);

      vi.setSystemTime(11_250);
      trainer.push({ powerWatts: 210 }, Date.now());
      vi.setSystemTime(12_100);
      trainer.push({ powerWatts: 210 }, Date.now());
      expect(onSample).toHaveBeenCalledTimes(2);
    });
  });
});
