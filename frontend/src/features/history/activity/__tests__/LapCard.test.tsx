import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n';
import theme from '@/theme/theme';
import type { ActivityLap } from '@/types/activity';

import LapCard from '../LapCard';

const lap: ActivityLap = {
  lapIndex: 0, name: 'Interwał 1', startIndex: 0, endIndex: 3, distanceM: 5000, elapsedTimeSec: 600, movingTimeSec: 600,
  avgSpeedMs: 8.3, maxSpeedMs: 10, avgHeartrate: 150, maxHeartrate: 165, avgPowerW: 250, maxPowerW: 400, avgCadence: 90,
  totalElevationGain: 42.4, normalizedPowerW: 260, variabilityIndex: 1.04, powerDropPct: 3.2, intensityClass: 'THRESHOLD',
};
const empty: ActivityLap = {
  ...lap, name: undefined, avgHeartrate: null, avgPowerW: null, avgCadence: null, totalElevationGain: null, normalizedPowerW: null,
  variabilityIndex: null, powerDropPct: null, avgSpeedMs: null, intensityClass: null,
};

beforeAll(() => {
  (globalThis as Record<string, unknown>).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});

function renderCard(props: Partial<React.ComponentProps<typeof LapCard>> = {}) {
  return render(
    <I18nProvider>
      <ThemeProvider theme={theme}>
        <LapCard lap={lap} index={0} sportType="Ride" isBestPower={false} isBestNP={false} isExpanded={false} onToggleExpand={vi.fn()} {...props} />
      </ThemeProvider>
    </I18nProvider>,
  );
}

describe('LapCard', () => {
  it('shows the lap name, intensity and primary values', () => {
    const { container } = renderCard();
    expect(screen.getByText('Interwał 1')).toBeDefined();
    expect(screen.getByText('Próg')).toBeDefined();
    expect(screen.getByText('250 W')).toBeDefined();
    expect(screen.getByText('150')).toBeDefined();
    expect(screen.getByText('+42 m')).toBeDefined();
    expect(screen.getByText('90 rpm')).toBeDefined();
    expect(container.textContent).not.toMatch(/NaN|undefined|null/);
  });

  it('marks the best power and NP laps', () => {
    renderCard({ isBestPower: true, isBestNP: true });
    expect(screen.getByText('Najmoc')).toBeDefined();
    expect(screen.getAllByText('NP').length).toBe(2); // pill + the metric of the collapsed section
  });

  it('shows dashes and a fallback name when fields are missing, with no NaN', () => {
    const { container } = renderCard({ lap: empty, index: 2, isExpanded: true });
    expect(screen.getByText('Okr. 3')).toBeDefined();
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(2);
    expect(container.textContent).not.toMatch(/NaN|undefined|null/);
  });

  it('shows the advanced metrics only when expanded and toggles on click', async () => {
    const onToggleExpand = vi.fn();
    renderCard({ isExpanded: true, onToggleExpand });
    expect(screen.getByText('VI')).toBeDefined();
    expect(screen.getByText('-3.2%')).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Ukryj szczegóły okrążenia' }));
    expect(onToggleExpand).toHaveBeenCalledOnce();
  });
});
