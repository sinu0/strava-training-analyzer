import { ThemeProvider } from '@mui/material/styles';
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import theme from '@/theme/theme';

import MediaDock from '../MediaDock';

vi.mock('../ReaderView', () => ({ default: () => null }));

const renderDock = (ducked = false) => render(<ThemeProvider theme={theme}><MediaDock paused={false} ducked={ducked} /></ThemeProvider>);

describe('MediaDock', () => {
  beforeEach(() => localStorage.clear());

  it('keeps a fixed name on the reader toggle and carries the state in aria-pressed', () => {
    renderDock();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'https://example.com/article' } });
    fireEvent.submit(screen.getByRole('textbox').closest('form')!);
    const toggle = document.querySelector('button[aria-pressed]') as HTMLElement;
    const name = toggle.getAttribute('aria-label');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(toggle.getAttribute('aria-label')).toBe(name);
  });
});
