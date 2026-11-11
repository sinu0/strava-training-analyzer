import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import type { Decorator } from '@storybook/react-vite';

/**
 * Story decorator that pins one query in `loading` (request never settles) or `error` state.
 * Needed because an unseeded query is not a failure in Storybook: the dev server answers `/api/*`
 * with index.html (200), so the component would receive an HTML string.
 */
export function withQueryState(key: QueryKey, state: 'loading' | 'error'): Decorator {
  function Prime({ children }: { children: ReactNode }) {
    const client = useQueryClient();
    useState(() => {
      client.setQueryDefaults(key, { retryOnMount: false });
      // the hook's own fetch on mount dedupes onto this in-flight request
      void client.prefetchQuery({
        queryKey: key,
        queryFn: () => (state === 'loading' ? new Promise<never>(() => {}) : Promise.reject(new Error('Storybook: backend offline'))),
      });
      return null;
    });
    return children;
  }
  return (Story) => <Prime><Story /></Prime>;
}
