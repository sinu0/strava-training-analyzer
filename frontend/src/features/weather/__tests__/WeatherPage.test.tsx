import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import WeatherPage from '@/features/weather/WeatherPage';
import theme from '@/theme/theme';

vi.mock('@/features/weather/components/WeatherStudioMap', () => ({
  default: () => <div>Weather map</div>,
}));

const saved = vi.hoisted(() => ({ locations: undefined as undefined | Array<{ id: string; name: string; latitude: number; longitude: number; active: boolean }> }));
vi.mock('@/features/weather/useWeather', () => ({
  useWeatherLocations: () => ({ data: saved.locations }),
  useWeatherGradient: () => ({
    data: {
      locationName: 'Kraków',
      current: {
        temperature: 17,
        windSpeed: 11,
        precipitation: 0,
        weatherCode: 1,
        weatherDescription: 'Słonecznie',
        outdoorScore: 82,
        warnings: [],
      },
      days: [
        {
          date: '2026-04-27',
          dailyScore: 80,
          bestWindowStart: '09:00',
          bestWindowEnd: '11:00',
          bestWindowScore: 85,
          tempMin: 10,
          tempMax: 19,
          precipitationSum: 0,
          windSpeedMax: 14,
          weatherCode: 1,
          weatherDescription: 'Słonecznie',
          hourlyScores: [
            { hour: '09:00', score: 84, temperature: 15, windSpeed: 9, precipitation: 0, weatherCode: 1 },
            { hour: '10:00', score: 85, temperature: 17, windSpeed: 10, precipitation: 0, weatherCode: 1 },
          ],
        },
      ],
    },
  }),
  useWeatherPointGradient: () => ({
    data: {
      locationName: 'Punkt testowy',
      current: {
        temperature: 16,
        windSpeed: 14,
        precipitation: 0,
        weatherCode: 1,
        weatherDescription: 'Słonecznie',
        outdoorScore: 76,
        warnings: [],
      },
      days: [
        {
          date: '2026-04-27',
          dailyScore: 78,
          bestWindowStart: '10:00',
          bestWindowEnd: '12:00',
          bestWindowScore: 82,
          tempMin: 9,
          tempMax: 18,
          precipitationSum: 0,
          windSpeedMax: 18,
          weatherCode: 1,
          weatherDescription: 'Słonecznie',
          hourlyScores: [
            { hour: '09:00', score: 74, temperature: 13, windSpeed: 12, precipitation: 0, weatherCode: 1 },
            { hour: '10:00', score: 82, temperature: 15, windSpeed: 10, precipitation: 0, weatherCode: 1 },
            { hour: '11:00', score: 81, temperature: 17, windSpeed: 11, precipitation: 0, weatherCode: 1 },
          ],
        },
      ],
    },
  }),
  useAddWeatherLocation: () => ({ mutate: vi.fn(), isPending: false }),
  useActivateWeatherLocation: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteWeatherLocation: () => ({ mutate: vi.fn(), isPending: false }),
  useRefreshWeatherCache: () => ({ mutate: vi.fn(), isPending: false }),
}));

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <MemoryRouter>
          <WeatherPage />
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

const KRAKOW = { id: 'krk', name: 'Kraków', latitude: 50.0614, longitude: 19.9366, active: true };

describe('WeatherPage', () => {
  beforeEach(() => {
    localStorage.clear();
    saved.locations = [KRAKOW];
  });

  it('shows the active location once it loads and does not compare it with itself', () => {
    saved.locations = undefined;
    const view = renderPage();
    view.unmount();
    saved.locations = [{ ...KRAKOW, name: 'Krosno', latitude: 49.6886, longitude: 21.7706 }];
    renderPage();
    expect(screen.getByText('Krosno · 49.6886, 21.7706')).toBeDefined();
  });

  it('compares a picked point with the active location', () => {
    localStorage.setItem('weather-studio-point-v2', JSON.stringify({ lat: 49.6886, lon: 21.7706, label: 'Krosno' }));
    renderPage();
    expect(screen.getByText(/^Krosno · 49\.6886, 21\.7706 · Tu .*w lokalizacji Kraków/)).toBeDefined();
  });

  it('renders the weather studio with the algorithm controls collapsed', () => {
    renderPage();

    expect(screen.getAllByText('Studio pogody').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Sterowanie algorytmem' }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.getAllByText('Decyzja treningowa').length).toBeGreaterThan(0);
    expect(screen.getByText('Weather map')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Zapisz punkt jako lokalizację' })).toBeDefined();
  });

  it('opens saved-location management instead of refreshing weather', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Zarządzaj lokalizacjami' }));

    expect(screen.getByRole('menu')).toBeDefined();
    expect(screen.getByRole('menuitem', { name: 'Dodaj lokalizację' })).toBeDefined();
  });
});
