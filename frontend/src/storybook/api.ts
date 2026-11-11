import { AxiosError } from 'axios';

import apiClient from '@/api/client';

/**
 * Story `beforeEach` that answers every apiClient request without a backend: `pending` never settles
 * (loading states), `error` fails like a lost network. preview.tsx applies `pending` to every story, so
 * anything not seeded through `parameters.queryData` shows as loading — never the dev server's HTML page.
 */
export function apiResponds(state: 'pending' | 'error') {
  return () => {
    const previous = apiClient.defaults.adapter;
    // the failure skips the global error toast: its fade-in trips axe colour contrast mid-animation
    apiClient.defaults.adapter = (config) =>
      state === 'pending'
        ? new Promise(() => {})
        : Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK', Object.assign(config, { skipErrorNotification: true })));
    return () => {
      apiClient.defaults.adapter = previous;
    };
  };
}
