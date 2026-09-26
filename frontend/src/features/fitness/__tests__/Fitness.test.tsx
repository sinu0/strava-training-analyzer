import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n';
import theme from '@/theme/theme';

import FitnessPanel from '../FitnessPanel';
import RideCardiacCostCard from '../RideCardiacCostCard';

import type { HrModelHistory, RideCardiacCost } from '../types';

const hooks = vi.hoisted(() => ({
  history: { data: undefined as HrModelHistory | undefined, isLoading: false, isError: false, refetch: vi.fn() },
  ride: { data: undefined as RideCardiacCost | null | undefined },
}));

vi.mock('../useFitness', () => ({
  useHrModelHistory: () => hooks.history,
  useRideCardiacCost: () => hooks.ride,
  useLatestTrainingState: () => ({ data: null }),
}));

beforeAll(() => {
  (globalThis as Record<string, unknown>).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});

function renderUi(node: React.ReactNode) {
  return render(<I18nProvider><ThemeProvider theme={theme}>{node}</ThemeProvider></I18nProvider>);
}

describe('FitnessPanel', () => {
  it('compares the latest reliable window with the fixed reference', () => {
    hooks.history.data = {
      modelVersion: 'hr-model-4',
      hrMax: 186,
      reference: { from: '2025-06-22', to: '2025-08-20', days: 12, powerAt80HrMax: 200, hrAt200: 150, tauSec: 70 },
      days: [
        { date: '2026-05-01', tauSec: 60, r2: 0.7, reliable: true, trustWeight: 1, powerAt80HrMax: 210, hrAt200: 146, powerLt1: 170, powerLt2: 260 },
        { date: '2026-05-10', tauSec: 10, r2: -0.4, reliable: false, trustWeight: 1, powerAt80HrMax: 400 },
      ],
    };
    renderUi(<FitnessPanel from="2025-01-01" to="2026-09-26" />);

    expect(screen.getByText('+5,0% vs odniesienie')).toBeDefined();
    expect(screen.getByText('210 W')).toBeDefined();
    expect(screen.getByText('HRmax użyte: 186 bpm')).toBeDefined();
  });

  it('explains what is missing without reliable windows', () => {
    hooks.history.data = { days: [{ date: '2026-05-10', r2: -0.4, reliable: false }] };
    renderUi(<FitnessPanel from="2025-01-01" to="2026-09-26" />);
    expect(screen.getByText('Brak wiarygodnych okien modelu tętna')).toBeDefined();
  });
});

describe('RideCardiacCostCard', () => {
  it('shows cardiac cost and durability bins', () => {
    hooks.ride.data = {
      activityId: 'a1', residualBpm: -4.2,
      durability: [
        { fromKj: 0, toKj: 1000, residualBpm: -5.1, minutes: 55 },
        { fromKj: 1000, toKj: 2000, residualBpm: 1.2, minutes: 40 },
      ],
    };
    renderUi(<RideCardiacCostCard activityId="a1" />);

    expect(screen.getByText('Taniej niż zwykle')).toBeDefined();
    expect(screen.getByText('-4,2 bpm')).toBeDefined();
    expect(screen.getByText('1000–2000 kJ: +1,2 bpm · 40 min')).toBeDefined();
  });

  it('renders nothing without a result', () => {
    hooks.ride.data = null;
    const { container } = renderUi(<RideCardiacCostCard activityId="a1" />);
    expect(container.textContent).toBe('');
  });
});

describe('TrainingStateCard', () => {
  it('explains a suspected overreaching with its signals', async () => {
    vi.resetModules();
    vi.doMock('../useFitness', () => ({
      useLatestTrainingState: () => ({ data: { date: '2026-09-06', state: 'OVERREACHING_SUSPECTED', rawState: 'OVERREACHING_SUSPECTED',
        cardiacCostBpm: -6.2, rpeResidual: 1.8, formPct: -1.5, wellness: null, reasons: ['CARDIAC_COST_DOWN', 'RPE_UP'] } }),
    }));
    const { default: Card } = await import('../TrainingStateCard');
    renderUi(<Card />);

    expect(screen.getByText('Możliwe przeciążenie')).toBeDefined();
    expect(screen.getByText('-6,2 bpm')).toBeDefined();
    expect(screen.getByText('+1,8')).toBeDefined();
    expect(screen.getByText(/przeciążenia funkcjonalnego/)).toBeDefined();
    vi.doUnmock('../useFitness');
  });
});
