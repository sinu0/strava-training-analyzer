import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n';
import theme from '@/theme/theme';

import AnalysisPage from '../AnalysisPage';

vi.mock('../useAnalyticsQueries', () => ({
  usePeriodComparison: () => ({
    data: {
      period1: { from: '2026-01-01', to: '2026-03-25', activityCount: 10, totalDistanceM: 100_000, totalTimeSec: 36_000, totalElevationM: 1200 },
      period2: { from: '2025-10-09', to: '2025-12-31', activityCount: 8, totalDistanceM: 80_000, totalTimeSec: 28_000, totalElevationM: 900 },
      availability: 'AVAILABLE',
    },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useLoadAnalytics: () => ({ data: undefined, isLoading: false, isError: false, refetch: vi.fn() }),
  usePowerAnalytics: () => ({ data: undefined, isLoading: false, isError: false, refetch: vi.fn() }),
}));

vi.mock('@/features/history/useHistory', () => ({
  useHistoryActivities: () => ({ data: { items: [{ startedAt: '2026-09-06T08:49:29Z' }] } }),
}));

beforeAll(() => {
  (globalThis as Record<string, unknown>).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

function renderPage(entry = '/analysis') {
  return render(
    <I18nProvider>
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[entry]}>
          <AnalysisPage />
        </MemoryRouter>
      </ThemeProvider>
    </I18nProvider>,
  );
}

describe('AnalysisPage', () => {
  afterEach(() => window.localStorage.clear());

  it('renders the Polish page with both period selects by default', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Laboratorium wydolności' })).toBeDefined();
    expect(screen.getByRole('combobox', { name: 'Okres A (bazowy)' })).toBeDefined();
    expect(screen.getByRole('combobox', { name: 'Okres B (porównywany)' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Zamień okresy A i B' })).toBeDefined();
  });

  it('lists each metric as base → selected with the relative change', () => {
    renderPage();
    const table = screen.getByRole('table', { name: 'Kluczowe różnice (B vs A)' });
    expect(table.textContent).toContain('8 → 10');
    expect(table.textContent).toContain('900 m → 1200 m');
    expect(table.textContent).toContain('+2 (+25%)');
    expect(table.textContent).toContain('+300 m (+33%)');
    expect(screen.getByRole('tab', { name: /Porównanie okresów/, selected: true })).toBeDefined();
  });

  it('offers the weeks of the last ride when the range holds none', () => {
    renderPage('/analysis?tab=power&from=2026-10-01&to=2026-12-22');
    expect(screen.getByRole('alert').textContent).toContain('Ostatnia była 06.09.2026');
    fireEvent.click(screen.getByRole('button', { name: 'Pokaż 12 tygodni do ostatniej jazdy' }));
    expect(screen.queryByText(/W tym zakresie nie ma jazd/)).toBeNull();
    expect(screen.getByRole('combobox', { name: 'Zakres analizy' }).textContent).toContain('06.09.2026');
  });

  it('renders English text when the language is switched', async () => {
    window.localStorage.setItem('strava-analizator.language', 'en');
    renderPage();
    expect(await screen.findByText('Performance lab')).toBeDefined();
    expect(screen.getByText('Key differences (B vs A)')).toBeDefined();
  });
});
