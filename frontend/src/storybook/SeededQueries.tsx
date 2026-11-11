import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

/**
 * Renders hook-driven components on prepared data: each query key is pre-filled and never refetched,
 * so no backend is needed. Keys must match the hooks exactly. Unseeded queries stay loading/failing,
 * which is how stories show those states.
 */
export function SeededQueries({ data = [], children }: { data?: Array<[QueryKey, unknown]>; children: ReactNode }) {
  const [client] = useState(() => {
    const seeded = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity, refetchOnMount: false, refetchOnWindowFocus: false } },
    });
    data.forEach(([key, value]) => seeded.setQueryData(key, value));
    return seeded;
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
