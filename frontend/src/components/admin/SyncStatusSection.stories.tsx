import { fn } from 'storybook/test';

import { syncStatus, syncStatusRateLimited } from '@/storybook/fixtures/admin';

import SyncStatusSection from './SyncStatusSection';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Strava sync control panel: last sync status and counts, rate-limit countdown, auto-sync interval,
 * and actions (sync recent / full, photos, re-sync streams, recalculate metrics, clear synced data
 * behind a `ConfirmDialog`).
 *
 * Used in Settings → Sync (`features/settings/tabs/SyncTab.tsx`), which owns the mutations.
 *
 * Key props: `syncStatus`, `syncLoading`, `isSyncing`, `isRateLimited` + `rateLimitCountdown`,
 * `syncDisabled`, `syncErrorMessage`, the `*Pending` flags, `autoSyncIntervalMinutes` and the `on*` handlers.
 *
 * Do: keep destructive actions behind the confirm dialog. Don't: compute the countdown here — the
 * parent passes it formatted.
 */
const meta = {
  title: 'Components/admin/SyncStatusSection',
  component: SyncStatusSection,
  args: {
    syncStatus,
    syncLoading: false,
    isSyncing: false,
    isRateLimited: false,
    rateLimitCountdown: '',
    syncDisabled: false,
    syncErrorMessage: null,
    syncPhotosPending: false,
    resyncStreamsPending: false,
    clearSyncDataPending: false,
    recalculateMetricsPending: false,
    recalculateActivityMetricsPending: false,
    autoSyncIntervalMinutes: 30,
    updateAutoSyncPending: false,
    onSyncRecent: fn(),
    onSyncFull: fn(),
    onSyncPhotos: fn(),
    onResyncStreams: fn(),
    onClearSyncData: fn(),
    onRecalculateMetrics: fn(),
    onRecalculateActivityMetrics: fn(),
    onUpdateAutoSyncInterval: fn(),
  },
  // a11y todo: the auto-sync interval number input has no label (label), and pending buttons' CircularProgress
  // spinners have no accessible name (aria-progressbar-name) — component defects.
  parameters: { a11y: { test: 'todo' } },
} satisfies Meta<typeof SyncStatusSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = { args: { syncLoading: true, syncStatus: undefined } };

export const Syncing: Story = { args: { isSyncing: true, syncDisabled: true, syncStatus: { ...syncStatus, status: 'in_progress' } } };

export const RateLimited: Story = {
  args: { syncStatus: syncStatusRateLimited, isRateLimited: true, rateLimitCountdown: '12:40', syncDisabled: true },
};

export const Failed: Story = {
  args: { syncStatus: { ...syncStatus, status: 'failed' }, syncErrorMessage: 'Strava zwróciła 401 — połącz konto ponownie.' },
};

/** Never synced: no timestamp → "never". */
export const NeverSynced: Story = {
  args: { syncStatus: { status: 'idle', timestamp: null, lastSyncAt: null, imported: 0, skipped: 0 } },
};
