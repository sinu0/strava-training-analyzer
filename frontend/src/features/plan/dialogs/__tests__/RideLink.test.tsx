import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import CalendarDayDialog, { needsRideLink } from '@/features/plan/dialogs/CalendarDayDialog';
import theme from '@/theme/theme';
import type { CalendarDay, TrainingPlan } from '@/types/training';

const link = vi.fn();
let rides: unknown[] = [];
let candidatesError: unknown = null;
vi.mock('@/hooks/useTrainingPlan', () => ({
  useUpdatePlanStatus: () => ({ mutate: vi.fn() }),
  useDeleteTrainingPlan: () => ({ mutate: vi.fn() }),
  useRecordAdjustmentFeedback: () => ({ mutate: vi.fn() }),
  useRideCandidates: (_id: string, enabled: boolean) => ({ data: enabled ? rides : undefined, isLoading: false, isError: !!candidatesError, error: candidatesError }),
  useLinkRide: () => ({ mutate: link, isPending: false, isError: false }),
}));

const plan: TrainingPlan = {
  id: 'p1', date: '2026-09-05', plannedType: 'ENDURANCE', plannedTss: 30, plannedDurationMin: 30,
  plannedDescription: 'Poranek', actualActivityId: null, compliancePct: null, programId: null,
  workoutTemplateId: null, workoutTemplateName: null, targetPowerLowW: null, targetPowerHighW: null,
  status: 'COMPLETED', notes: null,
};

function show(p: TrainingPlan) {
  const day: CalendarDay = { date: p.date, planned: p, actual: null, compliance: null };
  render(<QueryClientProvider client={new QueryClient()}><ThemeProvider theme={theme}><MemoryRouter>
    <CalendarDayDialog day={day} open onClose={vi.fn()} />
  </MemoryRouter></ThemeProvider></QueryClientProvider>);
}

describe('manual ride link', () => {
  beforeEach(() => { link.mockClear(); rides = []; candidatesError = null; });

  it('decides when to offer the link', () => {
    expect(needsRideLink(plan)).toBe(true);
    expect(needsRideLink({ ...plan, actualActivityId: 'a' })).toBe(false);
    expect(needsRideLink({ ...plan, status: 'PLANNED' })).toBe(false);
    expect(needsRideLink({ ...plan, status: 'PLANNED', activityMatchStatus: 'AMBIGUOUS' })).toBe(true);
    expect(needsRideLink({ ...plan, date: '2999-01-01' })).toBe(false);
    expect(needsRideLink({ ...plan, status: 'SKIPPED' })).toBe(false);
  });

  it('says so when no rides are near the workout', () => {
    show(plan);
    fireEvent.click(screen.getByRole('button', { name: 'Połącz z jazdą' }));
    expect(screen.getByText('Nie znaleziono jazd w pobliżu treningu.')).toBeTruthy();
  });

  it('says "not ridden in the app" only for a 404, other errors are generic', () => {
    candidatesError = { isAxiosError: true, response: { status: 404 } };
    show(plan);
    fireEvent.click(screen.getByRole('button', { name: 'Połącz z jazdą' }));
    expect(screen.getByText(/nie był jechany w aplikacji/)).toBeTruthy();
  });

  it('shows a generic message for a non-404 error', () => {
    candidatesError = { isAxiosError: true, response: { status: 500 } };
    show(plan);
    fireEvent.click(screen.getByRole('button', { name: 'Połącz z jazdą' }));
    expect(screen.getByText('Nie udało się pobrać jazd.')).toBeTruthy();
  });

  it('links the picked ride', () => {
    rides = [{ id: 'r1', name: 'Trenażer wieczór', startedAt: '2026-09-05T18:00:00Z', elapsedTimeSec: 3600, sportType: 'VirtualRide' }];
    show(plan);
    fireEvent.click(screen.getByRole('button', { name: 'Połącz z jazdą' }));
    fireEvent.click(screen.getByText('Trenażer wieczór'));
    expect(link).toHaveBeenCalledWith({ planId: 'p1', activityId: 'r1' }, expect.anything());
  });
});
