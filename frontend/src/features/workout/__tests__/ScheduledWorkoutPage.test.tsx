import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ScheduledWorkoutPage from '@/features/workout/ScheduledWorkoutPage';
import { deliveryCapabilities, scheduledWorkout, workoutExecution } from '@/storybook/fixtures/workout';
import theme from '@/theme/theme';

const api = vi.hoisted(() => ({ start: vi.fn(), plan: vi.fn(), active: vi.fn(), end: vi.fn() }));
vi.mock('@/features/workout/workoutApi', () => ({
  getScheduledWorkout: api.plan,
  getActiveExecution: api.active,
  endExecution: api.end,
  takeOverExecution: vi.fn(),
  deliveryCapabilities: async () => deliveryCapabilities,
  startExecution: api.start,
  scheduledExportUrl: () => '#',
}));
vi.mock('@/pwa/PwaCapabilityBanner', () => ({ default: () => null }));

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[`/workout/scheduled/${scheduledWorkout.id}`]}>
          <Routes>
            <Route path="/workout/scheduled/:id" element={<ScheduledWorkoutPage />} />
            <Route path="/workout/:executionId" element={<p>player</p>} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('ScheduledWorkoutPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    api.start.mockResolvedValue(workoutExecution);
    api.active.mockResolvedValue(null);
  });

  it('ends the workout that blocks the start, whichever device holds it', async () => {
    api.plan.mockResolvedValue({ ...scheduledWorkout, status: 'PLANNED', actualActivityId: null });
    api.active.mockResolvedValue({ ...workoutExecution, scheduledWorkoutId: 'plan-other', deviceId: 'phone', deviceName: 'Android · Chrome', deviceSeenAt: new Date().toISOString() });
    api.end.mockResolvedValue({ ...workoutExecution, status: 'ABORTED' });
    show();
    expect(await screen.findByText('Otwarty na innym urządzeniu: Android · Chrome · działa teraz')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Rozpocznij na tym urządzeniu' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Zakończ trening' }));
    expect(api.end).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Zakończ trening' }));
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Rozpocznij na tym urządzeniu', hidden: true }).disabled).toBe(false));
    expect(api.end).toHaveBeenCalledTimes(1);
  });

  it('starts a new run when the stored key brings back one that already ended', async () => {
    api.plan.mockResolvedValue({ ...scheduledWorkout, status: 'SKIPPED', actualActivityId: null });
    localStorage.setItem(`workout-start-key:${scheduledWorkout.id}`, 'old');
    api.start.mockResolvedValueOnce({ ...workoutExecution, status: 'ABORTED' });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Rozpocznij na tym urządzeniu' }));
    await waitFor(() => expect(api.start).toHaveBeenCalledTimes(2));
    expect(api.start.mock.calls[0]?.[1]).toBe('old');
    expect(api.start.mock.calls[1]?.[1]).not.toBe('old');
  });

  it('starts a planned workout at once', async () => {
    api.plan.mockResolvedValue({ ...scheduledWorkout, status: 'PLANNED', actualActivityId: null });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Rozpocznij na tym urządzeniu' }));
    await waitFor(() => expect(api.start).toHaveBeenCalled());
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks before starting a workout that is already done', async () => {
    api.plan.mockResolvedValue({ ...scheduledWorkout, status: 'COMPLETED' });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Rozpocznij na tym urządzeniu' }));
    const dialog = await screen.findByRole('dialog', { name: 'Trening już wykonany' });
    expect(api.start).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Zacznij ponownie' }));
    await waitFor(() => expect(api.start).toHaveBeenCalled());
  });
});
