import { useQueryClient, type QueryKey } from '@tanstack/react-query';

import type { NewActivitiesCheck, StravaConfig, SyncStatus } from '@/types/admin';
import type { UiPreferences } from '@/types/uiPreferences';
import { DEFAULT_UI_PREFERENCES } from '@/utils/uiPreferences';

import type { Decorator } from '@storybook/react-vite';

/** Demo data for the app shell (top bar sync button, mobile navigation, RPE gate). */
export const stravaConfigured: StravaConfig = {
  clientId: '123456',
  clientIdSource: 'env',
  hasClientSecret: true,
  clientSecretSource: 'env',
  hasWebhookToken: true,
  webhookTokenSource: 'env',
};

export const stravaMissing: StravaConfig = { ...stravaConfigured, clientId: '', hasClientSecret: false };

export const syncIdle: SyncStatus = {
  status: 'completed',
  timestamp: '2026-11-11T06:30:00Z',
  lastSyncAt: '2026-11-11T06:30:00Z',
  imported: 2,
  skipped: 418,
};

export const syncInProgress: SyncStatus = { ...syncIdle, status: 'in_progress' };
export const syncRateLimited: SyncStatus = { ...syncIdle, status: 'rate_limited', rateLimitResetsAt: '2026-11-11T07:00:00Z' };

export const noNewActivities: NewActivitiesCheck = { hasNew: false, count: 0, lastSyncedAt: '2026-11-11T06:30:00Z' };
export const threeNewActivities: NewActivitiesCheck = { hasNew: true, count: 3, lastSyncedAt: '2026-11-09T18:10:00Z' };

export const customMobileNavigation: UiPreferences = {
  ...DEFAULT_UI_PREFERENCES,
  mobileNavigation: ['/', '/training', '/routes', '/profile'],
};

/** Every query the shell fires on mount, so layout stories render without a backend. */
export function shellQueries({
  stravaConfig = stravaConfigured,
  check = noNewActivities,
  sync = syncIdle,
  preferences = DEFAULT_UI_PREFERENCES,
}: { stravaConfig?: StravaConfig; check?: NewActivitiesCheck; sync?: SyncStatus; preferences?: UiPreferences } = {}): Array<[QueryKey, unknown]> {
  return [
    [['stravaConfig'], stravaConfig],
    [['newActivitiesCheck'], check],
    [['syncStatus'], sync],
    [['v2', 'ui-preferences'], preferences],
    [['v2', 'activity-feedback', 'pending'], { items: [] }],
  ];
}

/** Story decorator: keeps one query in flight forever, so a component shows its loading state. */
export function pendingQuery(queryKey: QueryKey): Decorator {
  return (Story) => {
    void useQueryClient().prefetchQuery({ queryKey, queryFn: () => new Promise<never>(() => undefined) });
    return Story();
  };
}
