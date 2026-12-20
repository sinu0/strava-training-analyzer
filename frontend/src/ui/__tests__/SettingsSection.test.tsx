import { ThemeProvider } from '@mui/material/styles';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { createAppTheme } from '@/theme/theme';

import SettingsSection, { ActionRow } from '../SettingsSection';

const wrap = (node: React.ReactNode) => render(<ThemeProvider theme={createAppTheme('dark')}>{node}</ThemeProvider>);

describe('SettingsSection', () => {
  it('renders the heading level, description, action and content', () => {
    wrap(<SettingsSection title="Sync" description="About" action={<button>Go</button>} level="h2">body</SettingsSection>);
    expect(screen.getByRole('heading', { level: 2, name: 'Sync' })).toBeDefined();
    expect(screen.getByText('About')).toBeDefined();
    expect(screen.getByText('body')).toBeDefined();
  });
});

describe('ActionRow', () => {
  it('names the button with the row label, calls onClick and blocks while pending', () => {
    const onClick = vi.fn();
    const { rerender } = wrap(<ActionRow label="Import" actionLabel="Run" onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: 'Run: Import' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<ThemeProvider theme={createAppTheme('dark')}><ActionRow label="Import" actionLabel="Run" pending onClick={onClick} /></ThemeProvider>);
    expect((screen.getByRole('button', { name: 'Run: Import' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
