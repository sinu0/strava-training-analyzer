import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n';
import theme from '@/theme/theme';

import { ActivityFormContent } from '../ActivityFormCard';
import FormAnalysisPanel from '../FormAnalysisPanel';
import { FormModelCard } from '../FormModelCard';
import FormValidationCard from '../FormValidationCard';

import type { ActivityForm, FormHistory, FormModelStatus } from '../types';

const hooks = vi.hoisted(() => ({
  model: { data: undefined as FormModelStatus | undefined, isLoading: false, isError: false, training: false, refetch: vi.fn() },
  history: { data: undefined as FormHistory | undefined, isLoading: false, isError: false, refetch: vi.fn() },
  train: { mutate: vi.fn(), isPending: false, isError: false },
}));

vi.mock('../useForm', () => ({
  useFormModel: () => hooks.model,
  useFormHistory: () => hooks.history,
  useTrainFormModel: () => hooks.train,
  useActivityForm: () => ({ data: null }),
}));

beforeAll(() => {
  (globalThis as Record<string, unknown>).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

function renderWithProviders(node: React.ReactNode) {
  return render(
    <I18nProvider>
      <ThemeProvider theme={theme}>
        <MemoryRouter>{node}</MemoryRouter>
      </ThemeProvider>
    </I18nProvider>,
  );
}

const trainedModel: FormModelStatus = {
  enabled: true,
  status: 'COMPLETED',
  modelVersion: 'day-form-1',
  trainedAt: '2026-09-26T10:00:00Z',
  rowCount: 13950,
  targets: [
    { target: 'speed', champion: 'lightgbm', trusted: true, scoredRows: 9000, baselineMae: 0.061, championMae: 0.043, algorithms: [] },
    { target: 'power', champion: 'baseline', trusted: false, scoredRows: 5000, baselineMae: 0.05, championMae: 0.05, algorithms: [] },
  ],
};

describe('FormAnalysisPanel', () => {
  beforeEach(() => {
    hooks.model.data = undefined;
    hooks.history.data = undefined;
    hooks.train.mutate.mockReset();
  });
  afterEach(() => window.localStorage.clear());

  it('explains how to switch the module on when ML is disabled', () => {
    hooks.model.data = { enabled: false, targets: [] };
    renderWithProviders(<FormAnalysisPanel from="2026-01-01" to="2026-09-26" />);
    expect(screen.getByText('Moduł ML jest wyłączony')).toBeDefined();
    expect(screen.queryByRole('button', { name: /Trenuj model/ })).toBeNull();
  });

  it('offers training when the module is on but never trained', () => {
    hooks.model.data = { enabled: true, targets: [] };
    renderWithProviders(<FormAnalysisPanel from="2026-01-01" to="2026-09-26" />);
    expect(screen.getByText('Model nie był jeszcze trenowany')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Trenuj model/ }));
    expect(hooks.train.mutate).toHaveBeenCalled();
  });

  it('shows rated days and best and worst rides', () => {
    hooks.model.data = trainedModel;
    hooks.history.data = {
      days: [
        { date: '2026-05-01', formClass: 'GOOD', formIndexPct: 4, trendPct: 1, deviationPct: 3, confidence: 0.6, activityCount: 1, effortCount: 5 },
        { date: '2026-05-03', formClass: 'BAD', formIndexPct: -3, trendPct: 1, deviationPct: -4, confidence: 0.6, activityCount: 1, effortCount: 5 },
      ],
      best: [{ activityId: 'a1', activityName: 'Szybka pętla', date: '2026-05-01', formClass: 'GOOD', deviationPct: 3 }],
      worst: [{ activityId: 'a2', activityName: 'Ciężki dzień', date: '2026-05-03', formClass: 'BAD', deviationPct: -4 }],
    };
    renderWithProviders(<FormAnalysisPanel from="2026-01-01" to="2026-09-26" />);
    expect(screen.getByText('Forma dzień po dniu')).toBeDefined();
    expect(screen.getByText('Ocenione dni')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Szybka pętla' }).getAttribute('href')).toBe('/activities/a1');
    expect(screen.getByText('Ciężki dzień')).toBeDefined();
  });
});

describe('FormModelCard', () => {
  it('marks targets that do not beat the baseline as unused', () => {
    renderWithProviders(<FormModelCard model={trainedModel} training={false} onTrain={vi.fn()} />);
    expect(screen.getByText('Używany')).toBeDefined();
    expect(screen.getByText('Nie bije bazy — nieużywany')).toBeDefined();
    expect(screen.getByRole('button', { name: /Trenuj ponownie/ })).toBeDefined();
  });

  it('disables training while a job runs', () => {
    renderWithProviders(<FormModelCard model={{ ...trainedModel, activeJob: { id: 'j', jobType: 'FORM_MODEL', stage: 'TRAIN_SCORE', status: 'RUNNING', attempt: 1 } }} training onTrain={vi.fn()} />);
    expect(screen.getByText('Etap: TRAIN_SCORE')).toBeDefined();
    expect((screen.getByRole('button', { name: /Trenuj ponownie/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('ActivityFormContent', () => {
  const form: ActivityForm = {
    modelVersion: 'day-form-1',
    summary: { activityId: 'a1', formClass: 'GOOD', formIndexPct: 3.5, deviationPct: 2.4, confidence: 0.62, effortCount: 7 },
    efforts: Array.from({ length: 7 }, (_, index) => ({
      effortId: `e${index}`,
      segmentId: index,
      segmentName: `Segment nr ${index}`,
      actualSpeedKmh: 30,
      expectedSpeedKmh: 29,
      speedDeltaPct: 3.4 - index,
    })),
  };

  it('shows the class, deviation and a collapsed segment list', () => {
    renderWithProviders(<ActivityFormContent form={form} />);
    expect(screen.getByText('Dobry dzień')).toBeDefined();
    expect(screen.getByText('62%')).toBeDefined();
    expect(screen.getByText('Segment nr 0')).toBeDefined();
    expect(screen.queryByText('Segment nr 6')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pokaż wszystkie (7)' }));
    expect(screen.getByText('Segment nr 6')).toBeDefined();
  });

  it('shows a dash, not 0, for unknown confidence and effort count', () => {
    renderWithProviders(<ActivityFormContent form={{ ...form, summary: { ...form.summary, confidence: undefined, effortCount: undefined }, efforts: [] }} />);
    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.queryByText('0')).toBeNull();
  });

  it('renders English labels', async () => {
    window.localStorage.setItem('strava-analizator.language', 'en');
    renderWithProviders(<ActivityFormContent form={form} />);
    expect(await screen.findByText('Form on this ride')).toBeDefined();
    expect(screen.getByText('Good day')).toBeDefined();
    window.localStorage.clear();
  });
});

describe('FormValidationCard', () => {
  it('shows validity checks with their interpretation', () => {
    renderWithProviders(<FormValidationCard validation={{
      splitHalf: { rides: 241, correlation: 0.877, spearmanBrown: 0.935 },
      persistence: [{ gapFromDays: 0, gapToDays: 3, correlation: 0.29, pairs: 204 }],
      restDays: [{ fromDays: 2, toDays: 2, meanDeviationPct: 4.1, days: 78 }, { fromDays: 6, toDays: 9999, meanDeviationPct: 0.9, days: 25 }],
      tsb: { correlation: -0.13, n: 280 },
      speedPowerAgreement: { correlation: 0.27, n: 170 },
      dayClasses: { GOOD: 60, NORMAL: 150, BAD: 55, UNKNOWN: 48 },
    }} />);

    expect(screen.getByText('0,94')).toBeDefined();
    expect(screen.getByText('-0,13')).toBeDefined();
    expect(screen.getByText('2–2 d')).toBeDefined();
    expect(screen.getByText('+4,10%')).toBeDefined();
    expect(screen.getByText('6+ d')).toBeDefined();
    expect(screen.getByText('n=25')).toBeDefined();
    expect(screen.getByText('Dni: dobre 60 · w normie 150 · słabsze 55 · bez oceny 48')).toBeDefined();
  });
});
