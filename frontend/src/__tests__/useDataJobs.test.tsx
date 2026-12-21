import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import apiClient from '@/api/client';
import { useCreateImportJob, useLatestProcessingJob, useTrackedJob } from '@/features/data/useDataJobs';

import type { ReactNode } from 'react';

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const mockedGet = vi.mocked(apiClient.get);
const mockedPost = vi.mocked(apiClient.post);
const POLL = { timeout: 4000 };

function job(status: string, id = 'j1') {
  return { status: 200, data: { id, status, stage: 'X' } } as never;
}

/** A hook under test next to one unrelated cached screen, whose invalidation shows that the caches were refreshed. */
function renderWithCache<T>(hook: () => T) {
  // like the app: seeded data is fresh, so only polling refetches it
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
  queryClient.setQueryData(['v2', 'activities'], { items: [] });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const isRefreshed = () => queryClient.getQueryState(['v2', 'activities'])?.isInvalidated;
  return { ...renderHook(hook, { wrapper }), isRefreshed };
}

describe('data job hooks', () => {
  beforeEach(() => vi.resetAllMocks());

  it.each(['COMPLETED', 'FAILED', 'RETRYABLE'])('refreshes every screen when a running job ends as %s', async (end) => {
    mockedGet.mockResolvedValueOnce(job('RUNNING'));
    const { result, isRefreshed } = renderWithCache(() => useLatestProcessingJob());
    await waitFor(() => expect(result.current.data?.status).toBe('RUNNING'));
    expect(isRefreshed()).toBe(false);

    mockedGet.mockResolvedValue(job(end));

    await waitFor(() => expect(isRefreshed()).toBe(true), POLL);
  });

  it('refreshes when a follow-up job replaces the running one between two polls', async () => {
    mockedGet.mockResolvedValueOnce(job('RUNNING', 'import'));
    const { result, isRefreshed } = renderWithCache(() => useLatestProcessingJob());
    await waitFor(() => expect(result.current.data?.id).toBe('import'));

    mockedGet.mockResolvedValue(job('RUNNING', 'form-model'));

    await waitFor(() => expect(isRefreshed()).toBe(true), POLL);
  });

  it('does not refresh for a job first seen already completed', async () => {
    mockedGet.mockResolvedValue(job('COMPLETED'));
    const { result, isRefreshed } = renderWithCache(() => useLatestProcessingJob());

    await waitFor(() => expect(result.current.data?.status).toBe('COMPLETED'));

    expect(isRefreshed()).toBe(false);
  });

  it('refreshes after a job that ended before the first poll', async () => {
    mockedGet.mockResolvedValueOnce(job('COMPLETED', 'old'));
    mockedPost.mockResolvedValue(job('QUEUED', 'fast'));
    const { result, isRefreshed } = renderWithCache(() => ({ tracked: useTrackedJob(), create: useCreateImportJob() }));
    await waitFor(() => expect(result.current.tracked.job?.id).toBe('old'));

    mockedGet.mockResolvedValue(job('COMPLETED', 'fast'));
    act(() => result.current.create.mutate('RECENT', { onSuccess: result.current.tracked.follow }));

    await waitFor(() => expect(result.current.tracked.job?.id).toBe('fast'));
    await waitFor(() => expect(isRefreshed()).toBe(true), POLL);
  });

  it('follows a job that was already running when the screen opened', async () => {
    mockedGet.mockResolvedValue(job('RUNNING', 'started-elsewhere'));
    const { result } = renderWithCache(() => useTrackedJob());

    await waitFor(() => expect(result.current.job?.id).toBe('started-elsewhere'));
  });
});
