import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { it, expect } from 'vitest';

import Sidebar from '../components/layout/Sidebar';
import theme from '../theme/theme';

it('renders the decision-first primary and secondary navigation', () => {
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <Sidebar width={240} open={true} />
      </MemoryRouter>
    </ThemeProvider>,
  );

  // desktop icon rail: labels are the links' accessible names (shown as tooltips)
  for (const label of ['Dzisiaj', 'Historia', 'Analiza', 'Plan', 'Trasy', 'Pogoda', 'Zdrowie', 'Profil', 'Dane', 'Ustawienia']) {
    expect(screen.getByRole('link', { name: label })).toBeDefined();
  }
  expect(screen.getByRole('link', { name: 'Dzisiaj' }).getAttribute('aria-current')).toBe('page');
  expect(screen.getByRole('link', { name: 'Plan' }).getAttribute('aria-current')).toBeNull();
});
