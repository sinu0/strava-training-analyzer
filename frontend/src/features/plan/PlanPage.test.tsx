import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { calendarDays, trainingContext } from '@/storybook/fixtures/plan';
import { comebackDays, scenarioNoStart, variedTemplates } from '@/storybook/fixtures/planRedesign';
import theme from '@/theme/theme';
import { localDate } from '@/utils/localDate';

import PlanPage from './PlanPage';

vi.mock('./useLoadScenario', () => ({ useLoadScenario: () => ({ data: scenarioNoStart, isLoading: false, isError: false }) }));
const createEntry = vi.fn();
const importZwo = vi.fn();
vi.mock('@/hooks/useTrainingContext', () => ({ useTrainingContext: () => ({ data: trainingContext }) }));
vi.mock('@/hooks/useTrainingPlan', () => ({
  useCalendarView: (from: string, to: string) => ({
    data: !from ? undefined : from === '2026-11-11' ? comebackDays() : calendarDays(from, to, localDate()), isLoading: false, isError: false,
  }),
  useWorkoutTemplates: () => ({ data: variedTemplates, isLoading: false }),
  useDeleteWorkoutTemplate: () => ({ mutate: vi.fn() }),
  useImportZwo: () => ({ mutate: importZwo, isPending: false, isError: false, error: null }),
  useCreateWorkoutEntry: () => ({ mutate: createEntry, isPending: false, isError: false }),
  useWorkoutTemplate: () => ({ data: null }),
  useUpdatePlanStatus: () => ({ mutate: vi.fn() }),
  useDeleteTrainingPlan: () => ({ mutate: vi.fn() }),
  useExportWorkout: () => ({ mutate: vi.fn() }),
  useRecordAdjustmentFeedback: () => ({ mutate: vi.fn(), isPending: false }),
}));

function renderAt(route: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[route]}><PlanPage /></MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('PlanPage', () => {
  it('uploads a chosen ZWO file from the library', () => {
    renderAt('/training?tab=library');
    expect(screen.getByText('Importuj ZWO')).toBeDefined();
    const file = new File(['<workout_file/>'], 'w.zwo', { type: 'application/xml' });
    fireEvent.change(screen.getByTestId('zwo-input'), { target: { files: [file] } });
    expect(importZwo).toHaveBeenCalledWith(file, expect.anything());
  });

  it('runs the scenario from zero when there is no CTL/ATL start point', () => {
    renderAt('/training?tab=scenario&from=2026-11-11&to=2026-12-22');
    expect(screen.getByText('Brak punktu startowego')).toBeDefined();
    expect(screen.getByText('Forma rośnie')).toBeDefined();
    expect(screen.getByText('Start szacowany: CTL i ATL = 0 (brak danych z ostatnich dni).')).toBeDefined();

    fireEvent.change(screen.getByLabelText('CTL na start'), { target: { value: '60' } });
    expect(screen.getByText('Forma spada')).toBeDefined();
  });

  it('plans an empty calendar day from the library with that date and the workout length', () => {
    renderAt('/training?tab=library&date=2099-01-15');
    fireEvent.click(screen.getByRole('button', { name: /^Próg/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Zaplanuj w planie' }));
    expect((screen.getByLabelText('Data treningu') as HTMLInputElement).value).toBe('2099-01-15');
    expect((screen.getByLabelText('Czas docelowy (min)') as HTMLInputElement).value).toBe('70');
  });

  it('filters the library by type and search, with a power profile per tile', () => {
    renderAt('/training?tab=library');
    expect(screen.getByRole('img', { name: 'Tempo 2×20, 75 min' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /^Próg/ }));
    expect(screen.queryByRole('img', { name: 'Tempo 2×20, 75 min' })).toBeNull();
    expect(screen.getAllByText('Threshold 4×8').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Uruchom na trenażerze' }));
    expect(createEntry).toHaveBeenCalledWith(expect.objectContaining({ workoutTemplateId: 'template-5', date: localDate(), durationMin: 70 }), expect.anything());

    fireEvent.click(screen.getByRole('button', { name: 'Jazda swobodna' }));
    expect(createEntry).toHaveBeenLastCalledWith({
      date: localDate(), name: 'Jazda swobodna',
      scaledSteps: [{ type: 'freeRide', name: 'Jazda swobodna', durationType: 'OPEN' }],
    }, expect.anything());

    fireEvent.click(screen.getByRole('button', { name: 'Test rampowy (FTP)' }));
    expect(createEntry).toHaveBeenLastCalledWith(expect.objectContaining({
      date: localDate(), name: 'Test rampowy', scaledSteps: expect.arrayContaining([expect.objectContaining({ powerPctFtpLow: 46, durationSec: 60 })]),
    }), expect.anything());

    fireEvent.change(screen.getByLabelText('Szukaj sesji…'), { target: { value: 'zzz' } });
    expect(screen.getByText('Żadna sesja nie pasuje do filtra.')).toBeDefined();
  });

  it('selects a calendar day and shows it beside the grid', () => {
    renderAt('/training');
    expect(screen.getByRole('heading', { name: 'Kalendarz' })).toBeDefined();
    expect(screen.getByText('Ten tydzień')).toBeDefined();
    fireEvent.click(screen.getAllByRole('button', { name: /Sweet Spot 3×12/ })[0]!);
    expect(screen.getByRole('heading', { name: 'Sweet Spot 3×12' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Otwórz dzień' })).toBeDefined();
  });
});
