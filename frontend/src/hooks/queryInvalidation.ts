import type { QueryClient } from '@tanstack/react-query';

const PROFILE_QUERY_KEYS = [['profile'], ['achievements']] as const;
const WEIGHT_QUERY_KEYS = [['weightOverview'], ['weightHistory']] as const;

function invalidateKeys(queryClient: QueryClient, queryKeys: readonly (readonly string[])[]): void {
  queryKeys.forEach((queryKey) => {
    queryClient.invalidateQueries({ queryKey: [...queryKey] });
  });
}

/**
 * After a sync, import or recalculation any screen can be stale. Single-user app: refresh everything,
 * only queries that are on screen actually refetch.
 */
export function invalidateAfterDataChange(queryClient: QueryClient): void {
  void queryClient.invalidateQueries();
}

export function invalidateProfileQueries(queryClient: QueryClient): void {
  invalidateKeys(queryClient, PROFILE_QUERY_KEYS);
}

export function invalidateWeightQueries(queryClient: QueryClient): void {
  invalidateKeys(queryClient, WEIGHT_QUERY_KEYS);
}
