import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import theme from '@/theme/theme';
import type { WorkoutExecution } from '@/types/training';

import WorkoutPlayerPage from '../WorkoutPlayerPage';


const store = vi.hoisted(() => ({
  load: vi.fn(), save: vi.fn(), clear: vi.fn(), lock: vi.fn(), takeLock: vi.fn(),
}));
const api = vi.hoisted(() => ({
  active: vi.fn(), get: vi.fn(), send: vi.fn(), flush: vi.fn(), claim: vi.fn(), takeOver: vi.fn(), end: vi.fn(),
}));

vi.mock('../offlineStore', () => ({
  loadActiveExecution: store.load,
  saveActiveExecution: store.save,
  clearActiveExecution: store.clear,
  acquireExecutionLock: store.lock,
  takeExecutionLock: store.takeLock,
}));
vi.mock('../workoutApi', () => ({
  getActiveExecution: api.active,
  getExecution: api.get,
  sendExecutionMutation: api.send,
  flushWorkoutQueue: api.flush,
  claimExecution: api.claim,
  takeOverExecution: api.takeOver,
  endExecution: api.end,
}));

function execution(status: WorkoutExecution['status'] = 'RUNNING'): WorkoutExecution {
  const start = Date.now();
  return {
    id: 'execution-1', scheduledWorkoutId: 'plan-1', workoutNameSnapshot: 'Próg 2 x 10',
    stepsSnapshot: [
      { type: 'steady', name: 'Próg', durationSec: 600, powerPctFtpLow: 95, powerPctFtpHigh: 100 },
      { type: 'freeRide', name: 'Swobodnie', durationType: 'LAP_BUTTON' },
    ],
    ftpWatts: 280, lthrBpm: null, maxHrBpm: null, restingHrBpm: null,
    startedAt: new Date(start).toISOString(), finishedAt: status === 'COMPLETED' ? new Date(start).toISOString() : null,
    status, currentStepIndex: 0, workoutElapsedMs: 20_000, stepElapsedMs: 20_000,
    runningSince: status === 'RUNNING' ? new Date(start).toISOString() : null,
    intensityAdjustmentPct: 0, skippedStepIndexes: [], repeatedStepIndexes: [],
    rpe: null, feeling: null, notes: null, activityId: null, activityMatchStatus: 'PENDING',
    complianceStatus: 'UNKNOWN', complianceScore: null, complianceAlgorithmVersion: 'v1',
    deliveryMethod: 'ON_DEVICE', stateVersion: 1, updatedAt: new Date(start).toISOString(),
  };
}

function renderPlayer() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/workout/execution-1']}>
          <Routes><Route path="/workout/:executionId" element={<WorkoutPlayerPage />} /></Routes>
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('WorkoutPlayerPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.lock.mockReturnValue(() => undefined);
    store.save.mockResolvedValue(undefined);
    store.clear.mockResolvedValue(undefined);
    api.active.mockResolvedValue(null);
    api.get.mockRejectedValue(new Error('Execution unavailable'));
    api.send.mockResolvedValue(null);
    api.flush.mockResolvedValue(0);
    api.claim.mockResolvedValue(null);
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('renders the full player with targets, controls, and Wake Lock fallback', async () => {
    store.load.mockResolvedValue(execution());
    renderPlayer();
    expect(await screen.findByRole('heading', { name: 'Próg' })).toBeInTheDocument();
    expect(screen.getByText('266–280')).toBeInTheDocument();
    const pause = screen.getByRole('button', { name: 'Pauza' });
    // Touch target of the main control stays well above the 48 px minimum.
    expect(parseFloat(window.getComputedStyle(pause).height)).toBeGreaterThanOrEqual(48);
    expect(await screen.findByText(/Wake Lock niedostępny/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pauza' }));
    await waitFor(() => expect(api.send).toHaveBeenCalledWith('execution-1', 'events', expect.objectContaining({ type: 'PAUSE' })));
    expect(screen.getByRole('button', { name: 'Wznów' })).toBeInTheDocument();
  });

  it('names the device that holds the workout and opens the player after taking it over', async () => {
    store.load.mockResolvedValue(null);
    api.active.mockResolvedValue(execution('PAUSED'));
    api.claim.mockResolvedValue({ ...execution('PAUSED'), deviceId: 'phone', deviceName: 'Android · Chrome', deviceSeenAt: new Date(Date.now() - 600_000).toISOString() });
    api.takeOver.mockImplementation(async () => { api.claim.mockResolvedValue(execution('PAUSED')); return execution('PAUSED'); });
    renderPlayer();
    expect(await screen.findByText('Otwarty na innym urządzeniu: Android · Chrome · ostatnio widziany 10 minut temu')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Próg' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Przejmij na to urządzenie' }));
    expect(await screen.findByRole('heading', { name: 'Próg' })).toBeInTheDocument();
    expect(api.takeOver).toHaveBeenCalledWith('execution-1');
  });

  it('takes the workout over from another tab', async () => {
    store.load.mockResolvedValue(execution());
    store.lock.mockReturnValue(null);
    store.takeLock.mockImplementation(() => { store.lock.mockReturnValue(() => undefined); });
    renderPlayer();
    fireEvent.click(await screen.findByRole('button', { name: 'Prowadź w tej karcie' }));
    expect(await screen.findByRole('heading', { name: 'Próg' })).toBeInTheDocument();
  });

  it('does not end a ride another device paused when only this device\'s timer ran out', async () => {
    const oneStep = { ...execution(), stepsSnapshot: [execution().stepsSnapshot[0]] };
    store.load.mockResolvedValue(null);
    // the server copy this device loaded still runs; by the end another device has paused it
    api.get.mockResolvedValueOnce({ ...oneStep, runningSince: new Date(Date.now() - 700_000).toISOString() })
      .mockResolvedValue({ ...oneStep, status: 'PAUSED', runningSince: null, workoutElapsedMs: 300_000, stepElapsedMs: 300_000 });
    renderPlayer();
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('button', { name: 'Wznów' })).toBeInTheDocument();
    expect(api.send).not.toHaveBeenCalledWith('execution-1', 'complete', expect.anything());
  });

  it('re-acquires the Wake Lock after the browser released it while the tab was hidden', async () => {
    const sentinel = { released: false, release: vi.fn(async () => undefined) };
    const request = vi.fn(async () => sentinel);
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
    try {
      store.load.mockResolvedValue(execution());
      renderPlayer();
      await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
      sentinel.released = true; // the browser drops the lock when the page is hidden
      fireEvent(document, new Event('visibilitychange'));
      await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    } finally {
      delete (navigator as { wakeLock?: unknown }).wakeLock;
    }
  });

  it('sends queued offline actions before asking the server for the active execution', async () => {
    store.load.mockResolvedValue(execution());
    renderPlayer();
    await waitFor(() => expect(api.active).toHaveBeenCalled());
    expect(api.flush).toHaveBeenCalled();
    expect(api.flush.mock.invocationCallOrder[0]).toBeLessThan(api.active.mock.invocationCallOrder[0] ?? 0);
  });

  it('offers device pairing and explains an unsupported browser', async () => {
    store.load.mockResolvedValue(execution());
    renderPlayer();
    await screen.findByRole('heading', { name: 'Próg' });
    expect(screen.getByText(/Połącz Suito i pasek tętna/)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Tryb sterowania trenażerem' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Urządzenia' }));
    expect(await screen.findByText(/nie udostępnia Web Bluetooth/)).toBeInTheDocument();
    expect(screen.getByLabelText('Nagrywaj przejazd w aplikacji')).not.toBeChecked();
  });

  it('shows loss and recovery of network without losing state', async () => {
    store.load.mockResolvedValue(execution());
    renderPlayer();
    await screen.findByRole('heading', { name: 'Próg' });
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline/)).toBeInTheDocument();
    fireEvent(window, new Event('online'));
    await waitFor(() => expect(api.flush).toHaveBeenCalled());
  });

  it('restores the local snapshot when the browser reports online but the server is unreachable', async () => {
    store.load.mockResolvedValue(execution());
    api.active.mockRejectedValue(new TypeError('Failed to fetch'));

    renderPlayer();

    expect(await screen.findByRole('heading', { name: 'Próg' })).toBeInTheDocument();
    expect(screen.getByText(/Offline/)).toBeInTheDocument();
  });

  it('shows completion, partial data explanation, and accessible RPE feedback', async () => {
    store.load.mockResolvedValue(execution('COMPLETED'));
    renderPlayer();
    expect(await screen.findByText('Trening ukończony')).toBeInTheDocument();
    expect(screen.getByText(/Dokładna ocena zostanie uzupełniona/)).toBeInTheDocument();
    expect(screen.getByText('RPE: nie podano')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zapisz podsumowanie' })).toHaveStyle({ minHeight: '48px' });
  });

  it('restores a completed execution by id when it is no longer active', async () => {
    store.load.mockResolvedValue(null);
    api.get.mockResolvedValue({ ...execution('COMPLETED'), rpe: 8, feeling: 'GOOD', notes: 'Mocno, ale równo' });

    renderPlayer();

    expect(await screen.findByText('Trening ukończony')).toBeInTheDocument();
    expect(screen.getByText('RPE: 8/10')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Mocno, ale równo')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('execution-1');
  });

  it('finishes an open-ended step as completed without asking, and asks before aborting a step in progress', async () => {
    store.load.mockResolvedValue(execution());
    const { unmount } = renderPlayer();
    await screen.findByRole('heading', { name: 'Próg' });
    fireEvent.click(screen.getByRole('button', { name: 'Zakończ' }));
    expect(await screen.findByRole('dialog', { name: 'Przerwać trening?' })).toBeInTheDocument();
    expect(api.send).not.toHaveBeenCalledWith('execution-1', 'abort', expect.anything());
    unmount();

    store.load.mockResolvedValue({ ...execution(), currentStepIndex: 1, workoutElapsedMs: 620_000, stepElapsedMs: 20_000 });
    renderPlayer();
    await screen.findByRole('heading', { name: 'Swobodnie' });
    fireEvent.click(screen.getByRole('button', { name: 'Zakończ' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await screen.findByText('Trening ukończony')).toBeInTheDocument();
    await waitFor(() => expect(api.send).toHaveBeenCalledWith('execution-1', 'complete', expect.anything()));
  });

  it('blocks a second active player', async () => {
    store.load.mockResolvedValue(execution());
    store.lock.mockReturnValue(null);
    renderPlayer();
    expect(await screen.findByText(/już otwarty w innej karcie/)).toBeInTheDocument();
  });
});
