import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n';
import theme from '@/theme/theme';

import ActivityFeedbackCard from '../ActivityFeedbackCard';
import FeedbackForm from '../FeedbackForm';
import RpeRequiredDialog from '../RpeRequiredDialog';

import type { ActivityFeedback, PendingFeedbackList } from '../types';

const hooks = vi.hoisted(() => ({
  pending: { data: undefined as PendingFeedbackList | undefined },
  activity: { data: undefined as ActivityFeedback | null | undefined, isLoading: false },
  save: { mutate: vi.fn(), isPending: false, isError: false },
}));

vi.mock('../useFeedback', () => ({
  usePendingFeedback: () => hooks.pending,
  useActivityFeedback: () => hooks.activity,
  useSaveFeedback: () => hooks.save,
}));

function renderUi(node: React.ReactNode) {
  return render(
    <I18nProvider>
      <ThemeProvider theme={theme}>{node}</ThemeProvider>
    </I18nProvider>,
  );
}

describe('FeedbackForm', () => {
  it('requires an RPE before saving and sends the chosen values', () => {
    const onSubmit = vi.fn();
    renderUi(<FeedbackForm saving={false} error={false} onSubmit={onSubmit} />);
    const save = screen.getByRole('button', { name: 'Zapisz ocenę' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    fireEvent.click(screen.getByRole('radio', { name: /^7 — Bardzo ciężko$/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Świeże' }));
    expect(screen.getByText('Bardzo ciężko')).toBeDefined();
    fireEvent.click(save);

    expect(onSubmit).toHaveBeenCalledWith({ rpe: 7, legs: 4, note: undefined });
  });
});

describe('RpeRequiredDialog', () => {
  beforeEach(() => {
    hooks.save.mutate.mockReset();
  });

  it('renders nothing when every activity is rated', () => {
    hooks.pending.data = { requiredFrom: '2026-09-26', items: [] };
    renderUi(<RpeRequiredDialog />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('blocks until the pending activity is rated and cannot be dismissed with Escape', () => {
    hooks.pending.data = {
      requiredFrom: '2026-09-26',
      items: [
        { activityId: 'a1', name: 'Poranna jazda', startedAt: '2026-09-26T06:00:00Z', movingTimeSec: 3600, distanceM: 30000 },
        { activityId: 'a2', name: 'Siłownia', startedAt: '2026-09-26T16:00:00Z', movingTimeSec: 2700 },
      ],
    };
    renderUi(<RpeRequiredDialog />);

    const dialog = screen.getByRole('dialog');
    expect(screen.getByText('Poranna jazda')).toBeDefined();
    expect(screen.getByText('1 z 2')).toBeDefined();
    expect(screen.queryByRole('button', { name: /zamknij|close/i })).toBeNull();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeDefined();

    fireEvent.click(screen.getByRole('radio', { name: /^5 — Ciężko$/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Zapisz ocenę' }));
    expect(hooks.save.mutate).toHaveBeenCalledWith({ activityId: 'a1', request: { rpe: 5, legs: undefined, note: undefined } });
  });
});

describe('ActivityFeedbackCard', () => {
  afterEach(() => {
    hooks.activity.data = undefined;
  });

  it('shows the saved rating and lets the user change it', () => {
    hooks.activity.data = { activityId: 'a1', rpe: 6, legs: 3, sessionLoad: 360, source: 'USER' };
    renderUi(<ActivityFeedbackCard activityId="a1" />);

    expect(screen.getByText('RPE 6/10')).toBeDefined();
    expect(screen.getByText('Obciążenie sRPE: 360')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Zmień ocenę' }));
    expect((screen.getByRole('radio', { name: /^6 — Ciężko\+$/ })).getAttribute('aria-checked')).toBe('true');
  });

  it('offers rating an unrated activity', () => {
    hooks.activity.data = null;
    renderUi(<ActivityFeedbackCard activityId="a1" />);
    expect(screen.getByText('Brak oceny tej aktywności.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Oceń' })).toBeDefined();
  });
});
