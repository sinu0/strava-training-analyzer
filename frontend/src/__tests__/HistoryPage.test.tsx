import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import HistoryPage from '@/features/history/HistoryPage';
import { useHistoryActivities } from '@/features/history/useHistory';
import theme from '@/theme/theme';

vi.mock('@/features/history/useHistory', () => ({
  useHistoryActivities: vi.fn(),
}));

function renderPage(initialEntry = '/activities') {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <HistoryPage />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe('HistoryPage V2', () => {
  beforeEach(() => {
    vi.mocked(useHistoryActivities).mockReturnValue({
      data: {
        items: [{
          id: 'activity-1',
          externalId: 'strava-1',
          sportType: 'cycling',
          name: 'Morning Ride',
          startedAt: '2026-07-18T07:01:16Z',
          movingTimeSec: 7566,
          distanceM: 57526,
          elevationGainM: 186,
          avgHeartrate: 149,
          avgPowerW: 161,
          avgSpeedMs: 7.6,
          calories: 1467,
          summaryPolyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
          primaryBenefit: 'TEMPO',
          trainingScore: 54,
        }],
        total: 1,
        page: 0,
        size: 20,
        totalPages: 1,
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useHistoryActivities>);
  });

  it('shows a route preview drawn from the polyline and useful ride metrics in list view', () => {
    renderPage();

    expect(screen.getByRole('table', { name: 'Lista jazd' })).toBeDefined();
    const preview = screen.getByLabelText('Ślad trasy: Morning Ride');
    expect(preview.querySelector('svg path')?.getAttribute('d')).toMatch(/^M [\d.]+ [\d.]+ L/);
    expect(screen.getByRole('link', { name: /Morning Ride/ }).getAttribute('href')).toBe('/activities/activity-1');
    expect(screen.getByText('57,5 km')).toBeDefined();
    expect(screen.getByText('161 W')).toBeDefined();
    expect(screen.getByText('149 bpm')).toBeDefined();
    expect(screen.getByText('Tempo')).toBeDefined();
  });

  it('shows a calm no-route placeholder instead of a trace when the ride has no GPS', () => {
    const result = vi.mocked(useHistoryActivities)({} as never);
    vi.mocked(useHistoryActivities).mockReturnValue({
      ...result,
      data: { ...result.data!, items: [{ ...result.data!.items[0]!, summaryPolyline: null }] },
    } as unknown as ReturnType<typeof useHistoryActivities>);
    renderPage();

    expect(screen.getByLabelText('Brak śladu GPS').querySelector('svg path[d^="M "]')).toBeNull();
  });

  it('goes to the last page when the asked one is past it', () => {
    const last = vi.mocked(useHistoryActivities)({} as never);
    vi.mocked(useHistoryActivities).mockImplementation(({ page }) => (page === 0 ? last
      : { ...last, data: { ...last.data!, items: [], page } }) as unknown as ReturnType<typeof useHistoryActivities>);
    renderPage('/activities?page=999&sportType=all');

    expect(screen.getByRole('link', { name: /Morning Ride/ })).toBeDefined();
    expect(useHistoryActivities).toHaveBeenLastCalledWith(expect.objectContaining({ page: 0, sportType: undefined }), true);
  });

  it('pages the calendar, which shows 100 rides at a time', () => {
    const one = vi.mocked(useHistoryActivities)({} as never);
    vi.mocked(useHistoryActivities).mockReturnValue({ ...one, data: { ...one.data!, total: 457, size: 100, totalPages: 5 } } as unknown as ReturnType<typeof useHistoryActivities>);
    renderPage('/activities?view=calendar');

    expect(screen.getByText(/18 lipca 2026/)).toBeDefined();
    expect(screen.getByRole('navigation', { name: /pagina|stron/i })).toBeDefined();
  });

  it('passes the global search query to the activities request', () => {
    renderPage('/activities?q=Morning%20Ride');

    expect(useHistoryActivities).toHaveBeenCalledWith(
      expect.objectContaining({ query: 'Morning Ride' }),
      true,
    );
    expect(screen.getByText('Wyniki dla „Morning Ride”')).toBeDefined();
  });
});
