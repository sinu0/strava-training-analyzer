import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';

import { I18nProvider } from '@/i18n';
import { demoLapsNoSensors } from '@/storybook/fixtures/activity';
import theme from '@/theme/theme';

import LapsTab from '../LapsTab';

beforeAll(() => {
  (globalThis as Record<string, unknown>).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});

describe('LapsTab compare header', () => {
  it('shows a dash, not 0 W, for laps without power', () => {
    const { container } = render(
      <I18nProvider><ThemeProvider theme={theme}><LapsTab laps={demoLapsNoSensors} sportType="Ride" /></ThemeProvider></I18nProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Porównaj' }));
    fireEvent.click(screen.getByText('Rozgrzewka'));
    expect(container.textContent).toMatch(/#1/);
    expect(container.textContent).not.toMatch(/(?<!\d)0 W/);
  });
});
