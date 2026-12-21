import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLinkRide } from '@/hooks/useTrainingPlan';

import type { ReactNode } from 'react';

vi.mock('@/api/client', () => ({ default: { post: vi.fn().mockResolvedValue({}) } }));

describe('useLinkRide', () => {
  it('refreshes the workout page and Today after linking', async () => {
    const client = new QueryClient();
    const spy = vi.spyOn(client, 'invalidateQueries');
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
    const { result } = renderHook(() => useLinkRide(), { wrapper });
    result.current.mutate({ planId: 'p1', activityId: 'a1' });
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ queryKey: ['scheduled-workout'] }));
    expect(spy).toHaveBeenCalledWith({ queryKey: ['v2', 'today'] });
  });
});
