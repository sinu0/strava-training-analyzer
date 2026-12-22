import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import apiClient from '@/api/client';
import { I18nProvider } from '@/i18n';
import theme from '@/theme/theme';

import AiTextCard from './AiTextCard';

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const api = vi.mocked(apiClient);
const WRITTEN = { available: true, summary: 'Jesteś w równowadze.', points: ['TSB wynosi -7.'] };

function renderCard(saved: object, auto: boolean) {
  api.get.mockResolvedValue({ data: saved });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}><I18nProvider><AiTextCard subject="rides/1" auto={auto} /></I18nProvider></ThemeProvider>
    </QueryClientProvider>,
  );
}

describe('AiTextCard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows a saved text without asking for a new one', async () => {
    renderCard(WRITTEN, true);

    expect(await screen.findByText('Jesteś w równowadze.')).toBeDefined();
    expect(screen.getByText('TSB wynosi -7.')).toBeDefined();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('is hidden when the texts are off, or the server does not answer', async () => {
    const { container } = renderCard({ available: false }, true);
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    await Promise.resolve();
    expect(container.textContent).toBe('');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('writes a missing text once by itself', async () => {
    api.post.mockResolvedValue({ data: WRITTEN });
    renderCard({ available: true }, true);

    expect(await screen.findByText('Jesteś w równowadze.')).toBeDefined();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('waits for a click when it must not write by itself', async () => {
    api.post.mockResolvedValue({ data: WRITTEN });
    renderCard({ available: true }, false);

    const button = await screen.findByRole('button', { name: 'Napisz komentarz' });
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(await screen.findByText('Jesteś w równowadze.')).toBeDefined();
  });

  it('does not repeat a failed request until asked', async () => {
    api.post.mockRejectedValueOnce(new Error('503')).mockResolvedValue({ data: WRITTEN });
    renderCard({ available: true }, true);

    const retry = await screen.findByRole('button', { name: 'Spróbuj ponownie' });
    expect(api.post).toHaveBeenCalledTimes(1);
    fireEvent.click(retry);
    expect(await screen.findByText('Jesteś w równowadze.')).toBeDefined();
    expect(api.post).toHaveBeenCalledTimes(2);
  });
});
