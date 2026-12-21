import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import apiClient from '@/api/client';

import ReaderView from '../ReaderView';

vi.mock('@/api/client', () => ({ default: { get: vi.fn() } }));

function renderReader(onShowPage = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><ReaderView url="https://example.org/a" onShowPage={onShowPage} /></QueryClientProvider>);
  return onShowPage;
}

describe('ReaderView', () => {
  beforeEach(() => { localStorage.clear(); vi.mocked(apiClient.get).mockReset(); });

  it('shows the article as large text and resizes it', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: {
      title: 'Strefa 2', siteName: 'example.org', url: 'https://example.org/a',
      blocks: [{ kind: 'HEADING', text: 'Ile jeździć' }, { kind: 'PARAGRAPH', text: 'Godzinę spokojnie.' }],
    } } as never);
    renderReader();

    expect(await screen.findByRole('heading', { name: 'Strefa 2' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Ile jeździć' })).toBeTruthy();
    expect(screen.getByText('Godzinę spokojnie.')).toBeTruthy();
    expect(apiClient.get).toHaveBeenCalledWith('/v2/reader', expect.objectContaining({ params: { url: 'https://example.org/a' } }));

    await userEvent.click(screen.getByRole('button', { name: 'Większy tekst' }));
    expect(JSON.parse(localStorage.getItem('workout-reader-scale') ?? 'null')).toBe(1.45);
  });

  it('explains why a page cannot be read and offers the original', async () => {
    const response = { status: 422, statusText: '', headers: {}, config: { headers: new AxiosHeaders() }, data: { code: 'BLOCKED_ADDRESS' } };
    vi.mocked(apiClient.get).mockRejectedValue(new AxiosError('422', 'ERR_BAD_REQUEST', undefined, undefined, response));
    const onShowPage = renderReader();

    expect(await screen.findByText('Adresy z sieci domowej nie są otwierane w trybie czytania.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Pokaż oryginalną stronę' }));
    expect(onShowPage).toHaveBeenCalled();
  });
});
