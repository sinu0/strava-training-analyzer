import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import apiClient from '@/api/client';
import { useLatestProcessingJob } from '@/features/data/useDataJobs';

import type { ReactNode } from 'react';

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const mockedGet = vi.mocked(apiClient.get);

function job(status: string) {
  return { status: 200, data: { id: 'j1', status, stage: 'X' } };
}

describe('useLatestProcessingJob', () => {
  beforeEach(() => vi.clearAllMocks());

  it('invalidates all queries when the polled job turns COMPLETED, not when first seen completed', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    queryClient.setQueryData(['v2', 'activities'], { items: [] });
    mockedGet.mockResolvedValueOnce(job('RUNNING') as never);
    const { result } = renderHook(() => useLatestProcessingJob(), { wrapper });
    await waitFor(() => expect(result.current.data?.status).toBe('RUNNING'));
    expect(queryClient.getQueryState(['v2', 'activities'])?.isInvalidated).toBe(false);

    mockedGet.mockResolvedValue(job('COMPLETED') as never);
    await waitFor(() => expect(result.current.data?.status).toBe('COMPLETED'), { timeout: 4000 });
    await waitFor(() => expect(queryClient.getQueryState(['v2', 'activities'])?.isInvalidated).toBe(true));
  });
});
