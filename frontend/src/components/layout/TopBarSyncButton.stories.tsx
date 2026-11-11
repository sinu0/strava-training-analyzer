import {
  shellQueries,
  stravaMissing,
  syncInProgress,
  syncRateLimited,
  threeNewActivities,
} from '@/storybook/fixtures/layout';

import TopBarSyncButton from './TopBarSyncButton';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Round sync button in the top bar. Shows a badge with the number of new Strava activities, a spinner
 * while a RECENT import job runs, and is disabled when Strava is not configured or rate-limited (the
 * tooltip explains why). On completion it invalidates training queries. Used by `TopBar` (lazy).
 *
 * Props: `onSyncComplete` (optional callback after a finished import).
 * Data: `['stravaConfig']`, `['newActivitiesCheck']`, `['syncStatus']`, `['v2', 'jobs', id]`.
 * Do: keep the state priority (syncing → not configured → rate-limited → failed → new → idle).
 * Don't: start syncs from elsewhere with ad-hoc calls — use `useCreateImportJob` like this button.
 */
const meta = {
  title: 'Components/layout/TopBarSyncButton',
  component: TopBarSyncButton,
  parameters: { queryData: shellQueries() },
} satisfies Meta<typeof TopBarSyncButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const NewActivities: Story = { parameters: { queryData: shellQueries({ check: threeNewActivities }) } };

export const Syncing: Story = {
  // a11y todo: the syncing CircularProgress has no accessible name (aria-progressbar-name).
  parameters: { queryData: shellQueries({ sync: syncInProgress }), a11y: { test: 'todo' } },
};

export const RateLimited: Story = { parameters: { queryData: shellQueries({ sync: syncRateLimited }) } };

export const StravaNotConfigured: Story = { parameters: { queryData: shellQueries({ stravaConfig: stravaMissing }) } };
