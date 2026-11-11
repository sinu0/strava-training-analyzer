import apiClient from '@/api/client';

/**
 * Story `beforeEach` for Loading states: every apiClient request stays pending until the story unmounts.
 * Without it an unseeded query hits the Storybook dev server and resolves with its HTML page, which
 * is neither loading nor an error.
 */
export function pendingApi() {
  const previous = apiClient.defaults.adapter;
  apiClient.defaults.adapter = () => new Promise(() => {});
  return () => {
    apiClient.defaults.adapter = previous;
  };
}
