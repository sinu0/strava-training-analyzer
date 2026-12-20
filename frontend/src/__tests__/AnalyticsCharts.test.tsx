import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, beforeAll, afterEach } from 'vitest';

import PMChart from '../features/analysis/charts/PMChart';
import PowerCurveChart from '../features/analysis/charts/PowerCurveChart';
import { I18nProvider } from '../i18n';
import theme from '../theme/theme';

beforeAll(() => {
  (globalThis as Record<string, unknown>).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

function renderWithTheme(ui: React.ReactElement) {
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
}

describe('PMChart', () => {
  it('renders with PMC data', () => {
    const { container } = renderWithTheme(
      <PMChart
        data={[
          { date: '2024-06-01', ctl: 55, atl: 70, tsb: -15, ctlDelta: 1.2, atlDelta: -0.8, tsbDelta: 2.0 },
          { date: '2024-06-02', ctl: 56, atl: 68, tsb: -12, ctlDelta: 1.0, atlDelta: -2.0, tsbDelta: 3.0 },
        ]}
      />,
    );
    expect(container.querySelector('.recharts-wrapper')).toBeDefined();
    expect(screen.getByRole('img', { name: /Wykres obciążenia PMC.*CTL 56.*ATL 68.*forma -12/i })).toBeDefined();
    expect(screen.getByText('Kondycja długoterminowa (CTL)')).toBeDefined();
    expect(screen.getByText('Zmęczenie krótkoterminowe (ATL)')).toBeDefined();
    expect(screen.getByText('Forma treningowa (TSB)')).toBeDefined();
    expect(screen.getByText(/CTL pokazuje trend około 42 dni/i)).toBeDefined();
  });

  it('shows empty state when no data', () => {
    renderWithTheme(<PMChart data={[]} />);
    expect(screen.getByText('Brak danych PMC dla wybranego zakresu.')).toBeDefined();
  });

  afterEach(() => window.localStorage.clear());

  it('renders English labels when the language is switched', async () => {
    window.localStorage.setItem('strava-analizator.language', 'en');
    render(
      <I18nProvider>
        <ThemeProvider theme={theme}>
          <PMChart data={[{ date: '2024-06-01', ctl: 55, atl: 70, tsb: -15, ctlDelta: 1.2, atlDelta: -0.8, tsbDelta: 2.0 }]} />
        </ThemeProvider>
      </I18nProvider>,
    );
    expect(await screen.findByText('Long-term fitness (CTL)')).toBeDefined();
  });
});

describe('PowerCurveChart', () => {
  it('renders with power curve data', () => {
    const { container } = renderWithTheme(
      <PowerCurveChart data={{ efforts: { 1: 800, 60: 350, 300: 280 } }} />,
    );
    expect(container.querySelector('.recharts-wrapper')).toBeDefined();
    expect(screen.getByRole('img', { name: /Krzywa mocy.*3 punkty.*800 W/i })).toBeDefined();
  });

  it('shows empty state when no data', () => {
    renderWithTheme(<PowerCurveChart data={undefined} />);
    expect(screen.getByText('Brak danych krzywej mocy.')).toBeDefined();
  });

  afterEach(() => window.localStorage.clear());

  it('renders the English empty state when the language is switched', async () => {
    window.localStorage.setItem('strava-analizator.language', 'en');
    render(
      <I18nProvider>
        <ThemeProvider theme={theme}>
          <PowerCurveChart data={undefined} />
        </ThemeProvider>
      </I18nProvider>,
    );
    expect(await screen.findByText('No power curve data.')).toBeDefined();
  });
});
