import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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

  it('does not reconnect known devices before the execution is loaded', async () => {
    renderHook(() => useTrainerSession(null, { search: '' }));
    await Promise.resolve();
    expect(source.reconnectKnown).not.toHaveBeenCalled();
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
});
