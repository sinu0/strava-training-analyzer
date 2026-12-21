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
  useForecast: () => ({ data: null }),
  useTrainingBlocks: () => ({ data: null }),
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

  it('takes latest from trusted days only and shows its date', () => {
    hooks.history.data = {
      reference: { from: '2025-06-22', to: '2025-08-20', days: 12, powerAt80HrMax: 200 },
      days: [
        { date: '2026-05-01', r2: 0.7, reliable: true, trustWeight: 1, powerAt80HrMax: 210 },
        { date: '2026-05-10', r2: 0.7, reliable: true, trustWeight: 0.3, powerAt80HrMax: 180 },
      ],
    };
    renderUi(<FitnessPanel from="2025-01-01" to="2026-09-26" />);
    expect(screen.getByText('210 W')).toBeDefined();
    expect(screen.queryByText('180 W')).toBeNull();
    expect(screen.getByText(/Ostatni wiarygodny pomiar: .*2026/)).toBeDefined();
  });

  it('shows no latest value when every day is a suspect window', () => {
    hooks.history.data = { days: [{ date: '2026-05-10', r2: 0.7, reliable: true, trustWeight: 0.3, powerAt80HrMax: 180 }] };
    renderUi(<FitnessPanel from="2025-01-01" to="2026-09-26" />);
    expect(screen.queryByText('180 W')).toBeNull();
    expect(screen.getByText(/Brak ostatniego wiarygodnego pomiaru/)).toBeDefined();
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
    expect(screen.getByText('1000–2000 kJ')).toBeDefined();
    expect(screen.getByText('+1,2 bpm')).toBeDefined();
    expect(screen.getByText('40 min')).toBeDefined();
  });

  it('shows a dash for a bin without residual or minutes, not +0 bpm / 0 min', () => {
    hooks.ride.data = {
      activityId: 'a1', residualBpm: 2,
      durability: [{ fromKj: 0, toKj: 1000, residualBpm: undefined, minutes: undefined }, { fromKj: 1000, toKj: 2000, residualBpm: 1.2, minutes: 40 }],
    };
    const { container } = renderUi(<RideCardiacCostCard activityId="a1" />);
    expect(container.textContent).not.toMatch(/0,0 bpm|(?<![\d,])0 min/);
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

describe('ForecastCard and TrainingBlocksCard', () => {
  it('shows a trusted forecast with the model comparison', async () => {
    vi.resetModules();
    vi.doMock('../useFitness', () => ({
      useForecast: () => ({ data: { trusted: true, champion: 'busso', nextDate: '2099-09-27', nextValue: -2.4,
        algorithms: [{ name: 'busso', mae: 5.78, rows: 129 }, { name: 'mean', mae: 6.19, rows: 129 }] } }),
    }));
    const { default: Card } = await import('../ForecastCard');
    renderUi(<Card />);
    expect(screen.getByText(/-2,4 bpm/)).toBeDefined();
    expect(screen.getByText('Busso (zmienna dawka)')).toBeDefined();
    expect(screen.getByText('5,78 bpm')).toBeDefined();
    vi.doUnmock('../useFitness');
  });

  it('shows a stale notice instead of a past forecast date', async () => {
    vi.resetModules();
    vi.doMock('../useFitness', () => ({
      useForecast: () => ({ data: { trusted: true, champion: 'busso', nextDate: '2020-01-02', nextValue: -2.4, algorithms: [] } }),
    }));
    const { default: Card } = await import('../ForecastCard');
    renderUi(<Card />);
    expect(screen.getByText(/Prognoza jest nieaktualna/)).toBeDefined();
    expect(screen.queryByText(/-2,4 bpm/)).toBeNull();
    vi.doUnmock('../useFitness');
  });

  it('keeps a change within the typical error neutral', async () => {
    vi.resetModules();
    vi.doMock('../useFitness', () => ({
      useTrainingBlocks: () => ({ data: { minBlocks: 6, associations: [],
        blocks: [{ from: '2026-02-24', to: '2026-04-06', powerAt80Change: 2 }, { from: '2026-04-07', to: '2026-05-18', powerAt80Change: 24 }] } }),
    }));
    const { default: Card } = await import('../TrainingBlocksCard');
    renderUi(<Card />);
    const look = (text: string) => {
      const style = getComputedStyle(screen.getByText(text).parentElement as HTMLElement);
      return `${style.color}|${style.borderColor}`;
    };
    expect(look('+2,0 W')).not.toBe(look('+24,0 W'));
    vi.doUnmock('../useFitness');
  });

  it('hides relations until there are enough blocks', async () => {
    vi.resetModules();
    vi.doMock('../useFitness', () => ({
      useTrainingBlocks: () => ({ data: { blockDays: 42, minBlocks: 6,
        blocks: [{ from: '2026-02-24', to: '2026-04-06', cyclingHoursPerWeek: 3.1, tssPerWeek: 187, strengthSessionsPerWeek: 0,
          meanIntensityFactor: 0.79, powerAt80Change: 24 }],
        associations: [{ feature: 'tssPerWeek', blocks: 5 }] } }),
    }));
    const { default: Card } = await import('../TrainingBlocksCard');
    renderUi(<Card />);
    expect(screen.getByText('+24,0 W')).toBeDefined();
    expect(screen.getByText(/Za mało bloków z oceną zmiany \(5 z minimum 6\)/)).toBeDefined();
    vi.doUnmock('../useFitness');
  });
});
