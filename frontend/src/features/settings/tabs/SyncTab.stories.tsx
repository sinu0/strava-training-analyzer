import { latestJobKey, retryableImportJob } from '@/storybook/fixtures/data';
import { autoSyncConfig, settingsQueries, syncStatus } from '@/storybook/fixtures/settingsScreens';

import SyncTab from './SyncTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → Sync: Strava sync status and actions (recent, full, photos, streams, recalculate), auto-sync interval, background jobs info.
 *
 * Data: `useSyncStatus` → `GET /sync/status` (key `['syncStatus']`), `useAutoSyncConfig` → `GET /sync/auto-sync-config` (key `['autoSyncConfig']`); every action starts a job through `features/data/useDataJobs` and follows it (`useTrackedJob`).
 * Built from `features/settings/admin/{SyncStatusSection,BackgroundJobsInfo}`.
 *
 * Do: disable actions while syncing or rate-limited. Don't: hide the rate-limit countdown.
 */
const meta = {
  title: 'Features/settings/SyncTab',
  component: SyncTab,
  parameters: { queryData: settingsQueries() },
} satisfies Meta<typeof SyncTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Strava rate limit: actions disabled with a countdown. */
export const RateLimited: Story = { parameters: { queryData: [[['syncStatus'], { ...syncStatus, status: 'rate_limited', rateLimitResetsAt: new Date(Date.now() + 12 * 60_000).toISOString() }], [['autoSyncConfig'], autoSyncConfig], [latestJobKey, retryableImportJob]] } };
