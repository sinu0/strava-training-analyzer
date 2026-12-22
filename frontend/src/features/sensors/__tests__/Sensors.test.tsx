import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n';
import theme from '@/theme/theme';

import ActivitySensorCard from '../ActivitySensorCard';
import SensorPeriodsSection from '../SensorPeriodsSection';

import type { ActivitySensorQuality, SensorPeriod } from '../types';

const hooks = vi.hoisted(() => ({
  periods: { data: [] as SensorPeriod[], isLoading: false, isError: false, refetch: vi.fn() },
  status: { mutate: vi.fn(), isPending: false },
  remove: { mutate: vi.fn(), isPending: false },
  create: { mutate: vi.fn(), isPending: false, isError: false },
  quality: { data: undefined as ActivitySensorQuality | undefined },
  override: { mutate: vi.fn(), isPending: false },
}));

vi.mock('../useSensors', () => ({
  useSensorPeriods: () => hooks.periods,
  useUpdatePeriodStatus: () => hooks.status,
  useDeletePeriod: () => hooks.remove,
  useCreatePeriod: () => hooks.create,
  useActivitySensorQuality: () => hooks.quality,
  useSetSensorOverride: () => hooks.override,
}));

beforeAll(() => {
  (globalThis as Record<string, unknown>).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});

function renderUi(node: React.ReactNode) {
  return render(<I18nProvider><ThemeProvider theme={theme}>{node}</ThemeProvider></I18nProvider>);
}

describe('SensorPeriodsSection', () => {
  it('lists periods and lets the user confirm a detected meter failure', () => {
    hooks.periods.data = [
      { id: 'p1', sensor: 'POWER', from: '2025-06-22', trust: 'TRUSTED', status: 'ACTIVE', source: 'USER', strict: false },
      { id: 'p2', sensor: 'POWER', from: '2023-03-01', to: '2023-06-30', trust: 'UNTRUSTED', status: 'PROPOSED',
        source: 'DETECTED', strict: false, note: 'median ratio 1.21 over 9 rides' },
    ];
    renderUi(<SensorPeriodsSection />);

    expect(screen.getByText('Wykryte okresy do sprawdzenia')).toBeDefined();
    expect(screen.getByText('Moc o 21% wyższa niż zwykle (mediana z 9 jazd).')).toBeDefined();
    expect(screen.getByText('Wiarygodny')).toBeDefined();
    expect(screen.getByText(/–\s*bez końca/)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Zatwierdź' }));
    expect(hooks.status.mutate).toHaveBeenCalledWith({ id: 'p2', status: 'ACTIVE' });
  });

  it('needs a start date before adding a period', () => {
    hooks.periods.data = [];
    renderUi(<SensorPeriodsSection />);
    expect((screen.getByRole('button', { name: 'Dodaj okres' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/Brak zdefiniowanych okresów/)).toBeDefined();
  });
});

describe('ActivitySensorCard', () => {
  it('shows trust per sensor and the climb check', () => {
    hooks.quality.data = {
      activityId: 'a1',
      power: { trust: 'SUSPECT', streamVerdict: 'OK', flaggedShare: 0.021 },
      heartRate: { trust: 'UNTRUSTED', streamVerdict: 'UNTRUSTED', flaggedShare: 0.2, override: 'UNTRUSTED' },
      calibration: { ratio: 1.12, verdict: 'OUT_OF_BAND', windows: 8 },
    };
    renderUi(<ActivitySensorCard activityId="a1" />);

    expect(screen.getByText('Podejrzany')).toBeDefined();
    expect(screen.getByText('Kontrola na podjazdach: 1,12')).toBeDefined();
    expect(screen.getByText('2,1% odrzuconych próbek')).toBeDefined();
  });
});
