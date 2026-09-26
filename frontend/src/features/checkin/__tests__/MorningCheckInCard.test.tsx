import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { I18nProvider } from '@/i18n';
import theme from '@/theme/theme';
import { localDate } from '@/utils/localDate';

import MorningCheckInCard from '../MorningCheckInCard';

const hooks = vi.hoisted(() => ({
  readiness: { data: undefined as unknown, isLoading: false },
  save: { mutate: vi.fn(), isPending: false, isError: false },
}));

vi.mock('@/hooks/useAnalytics', () => ({
  useReadiness: () => hooks.readiness,
  useSaveReadinessCheckIn: () => hooks.save,
}));

function renderCard() {
  return render(<I18nProvider><ThemeProvider theme={theme}><MorningCheckInCard /></ThemeProvider></I18nProvider>);
}

describe('MorningCheckInCard', () => {
  it('asks all four questions before saving', () => {
    hooks.readiness.data = {};
    renderCard();
    const save = screen.getByRole('button', { name: 'Zapisz check-in' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Sen 4' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Nogi 3' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Motywacja 5' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Bolesność mięśni 2' }));
    fireEvent.click(save);
    expect(hooks.save.mutate).toHaveBeenCalledWith(
      { sleepQuality: 4, legFreshness: 3, motivation: 5, soreness: 2 }, expect.anything());
  });

  it('shows a compact summary once done today', () => {
    hooks.readiness.data = { checkIn: { date: localDate(), sleepQuality: 4, legFreshness: 3, motivation: 5, soreness: 2, scoreAdjustment: 1 } };
    renderCard();
    expect(screen.getByText('Check-in zapisany')).toBeDefined();
    expect(screen.getByText('Sen 4/5 · Nogi 3/5 · Motywacja 5/5 · Bolesność 2/5')).toBeDefined();
  });
});
