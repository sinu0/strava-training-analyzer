import { fn } from 'storybook/test';

import { buildJobModel } from '@/features/data/dataJobsModel';
import type { ProcessingJob } from '@/features/data/useDataJobs';
import { syncStatus, syncStatusRateLimited } from '@/storybook/fixtures/admin';
import { completedImportJob, retryableImportJob } from '@/storybook/fixtures/data';

import SyncStatusSection from './SyncStatusSection';

import type { Meta, StoryObj } from '@storybook/react-vite';

const jobArgs = (job: ProcessingJob) => ({
  job, jobModel: buildJobModel(job, { pending: false, retryPending: false, now: Date.parse('2026-12-20T10:00:00Z') }),
});

/**
 * Strava sync control panel: last sync status and counts, rate-limit countdown, auto-sync interval,
 * and actions, each started as a job with progress (sync recent / full, photos, re-sync streams, recalculate everything).
 *
 * Used in Settings → Sync (`features/settings/tabs/SyncTab.tsx`), which owns the mutations.
 *
 * Key props: `syncStatus`, `job` + `jobModel` (`buildJobModel`), `busy` / `importDisabled`, `isRateLimited` +
 * `rateLimitCountdown`, `autoSyncIntervalMinutes` (undefined while loading) and the `on*` handlers.
 *
 * Don't: compute the countdown or the retry time here — the parent passes them formatted.
 */
const meta = {
  title: 'Components/admin/SyncStatusSection',
  component: SyncStatusSection,
  args: {
    syncStatus,
    syncLoading: false,
    isRateLimited: false,
    rateLimitCountdown: '',
    busy: false,
    importDisabled: false,
    errorMessage: null,
    ...jobArgs(completedImportJob),
    retryTime: null,
    autoSyncIntervalMinutes: 30,
    updateAutoSyncPending: false,
    onImport: fn(),
    onRecalculate: fn(),
    onUpdateAutoSyncInterval: fn(),
  },
} satisfies Meta<typeof SyncStatusSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** A recalculation job started from this screen: stage, status pill and progress bar. */
export const RecalculationRunning: Story = {
  args: {
    busy: true, importDisabled: true,
    ...jobArgs({ id: 'job-1', jobType: 'RECALCULATION', mode: 'ALL', stage: 'CALCULATE_METRICS', status: 'RUNNING', attempt: 1, createdAt: '2026-12-20T10:00:00Z', updatedAt: '2026-12-20T10:00:05Z' }),
  },
};

/** Strava's limit stopped the import; nothing can be started until it resumes on its own. */
export const RetryScheduled: Story = {
  args: { busy: true, importDisabled: true, ...jobArgs(retryableImportJob), retryTime: '20.12.2026, 11:15:00' },
};

export const Loading: Story = { args: { syncLoading: true, syncStatus: undefined, autoSyncIntervalMinutes: undefined } };

export const Syncing: Story = { args: { busy: true, importDisabled: true, syncStatus: { ...syncStatus, status: 'in_progress' } } };

export const RateLimited: Story = {
  args: { syncStatus: syncStatusRateLimited, isRateLimited: true, rateLimitCountdown: '12:40', importDisabled: true },
};

export const Failed: Story = {
  args: { syncStatus: { ...syncStatus, status: 'failed' }, errorMessage: 'Strava zwróciła 401 — połącz konto ponownie.' },
};

export const NothingNew: Story = {
  args: { check: { hasNew: false, count: 0, lastSyncedAt: '2026-12-18T08:00:00Z', checkedAt: '2026-12-20T10:00:00Z', failure: null } },
};

/** Strava could not be asked: the screen says so instead of "nothing new". */
export const CheckFailed: Story = {
  args: { check: { hasNew: false, count: 0, lastSyncedAt: '2026-12-18T08:00:00Z', checkedAt: null, failure: 'RATE_LIMITED' } },
};

/** Never synced: no timestamp → "never". */
export const NeverSynced: Story = {
  args: { syncStatus: { status: 'idle', lastSyncAt: null, imported: 0, skipped: 0, failed: 0 } },
};
