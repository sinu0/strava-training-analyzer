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

  it("says Strava's automatic lap name in the app's language and keeps a given one", () => {
    renderCard({ lap: { ...lap, name: 'Lap 3' }, index: 2 });
    expect(screen.getByText('Okrążenie 3')).toBeDefined();
    renderCard({ lap: { ...lap, name: 'Lap of honour' } });
    expect(screen.getByText('Lap of honour')).toBeDefined();
  });

  it('marks the best power and NP laps', () => {
    renderCard({ isBestPower: true, isBestNP: true });
    expect(screen.getByText('Najwyższa moc')).toBeDefined();
    expect(screen.getAllByText('NP').length).toBe(2); // pill + the metric of the collapsed section
  });

  it('cuts a lap from thinned streams by the stream step', () => {
    // full-rate lap samples 800–1600 in streams that keep one sample in 8: points 100–200 of 300
    const power = Array.from({ length: 300 }, () => 250);
    const time = Array.from({ length: 300 }, (_, i) => i * 8);
    const legendCount = (props: Partial<React.ComponentProps<typeof LapCard>>) => {
      const { unmount } = renderCard({ lap: { ...lap, startIndex: 800, endIndex: 1600 }, isExpanded: true, powerStream: power, timeStream: time, ...props });
      const count = screen.queryAllByText('Moc').length;
      unmount();
      return count;
    };
    // with the step the chart legend appears; without it the full-rate indexes fall past the stream: no chart
    expect(legendCount({ streamStep: 8 })).toBeGreaterThan(legendCount({}));
  });

  it('shows dashes and a fallback name when fields are missing, with no NaN', () => {
    const { container } = renderCard({ lap: empty, index: 2, isExpanded: true });
    expect(screen.getByText('Okrążenie 3')).toBeDefined();
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(2);
    expect(container.textContent).not.toMatch(/NaN|undefined|null/);
  });

  it('shows the advanced metrics only when expanded and toggles on click', async () => {
    const onToggleExpand = vi.fn();
    renderCard({ isExpanded: true, onToggleExpand });
    expect(screen.getByText('VI')).toBeDefined();
    expect(screen.getByText('-3,2%')).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Ukryj szczegóły okrążenia' }));
    expect(onToggleExpand).toHaveBeenCalledOnce();
  });
});
