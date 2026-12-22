import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { describe, expect, it, vi } from 'vitest';

import LoadFailureNotice from '@/components/layout/LoadFailureNotice';

const answer = (status: number) => new AxiosError('x', undefined, undefined, undefined, { status } as AxiosResponse);

function Screen({ load }: { load: () => Promise<string> }) {
  return <p>{useQuery({ queryKey: ['q'], queryFn: load, retry: false }).data ?? 'brak danych'}</p>;
}

const show = (load: () => Promise<string>) => render(
  <QueryClientProvider client={new QueryClient()}><LoadFailureNotice /><Screen load={load} /></QueryClientProvider>,
);

describe('LoadFailureNotice', () => {
  it('says that data did not load and goes away after a successful retry', async () => {
    const load = vi.fn().mockRejectedValueOnce(answer(502)).mockResolvedValue('dane');
    show(load);
    expect(await screen.findByText(/Część danych się nie wczytała/)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));
    expect(await screen.findByText('dane')).toBeDefined();
    await waitFor(() => expect(screen.queryByText(/Część danych się nie wczytała/)).toBeNull());
  });

  it('stays quiet when the server answered that there is nothing', async () => {
    const load = vi.fn().mockRejectedValue(answer(404));
    show(load);
    await waitFor(() => expect(load).toHaveBeenCalled());
    await Promise.resolve();
    expect(screen.queryByText(/Część danych się nie wczytała/)).toBeNull();
  });
});
