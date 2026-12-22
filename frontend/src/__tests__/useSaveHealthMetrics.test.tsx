import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import apiClient from '@/api/client';
import { useSaveHealthMetrics } from '@/hooks/useHealth';

import type { ReactNode } from 'react';

vi.mock('@/api/client', () => ({ default: { get: vi.fn(), put: vi.fn() } }));

describe('useSaveHealthMetrics', () => {
  it('saves the entry and refreshes overview, timeline and recovery', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    for (const key of [['healthOverview', 30], ['healthTimeline', 'a', 'b'], ['recoveryStatus']]) queryClient.setQueryData(key, {});
    vi.mocked(apiClient.put).mockResolvedValue({ status: 200, data: {} } as never);

    const { result } = renderHook(() => useSaveHealthMetrics(), { wrapper });
    act(() => result.current.mutate({ hrvRmssd: 55 }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(apiClient.put).toHaveBeenCalledWith('/health/metrics', { hrvRmssd: 55 }, { skipErrorNotification: true });
    expect(queryClient.getQueryState(['recoveryStatus'])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(['healthOverview', 30])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(['healthTimeline', 'a', 'b'])?.isInvalidated).toBe(true);
  });
});
