import BackgroundJobsInfo from './BackgroundJobsInfo';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Static explainer widget: how background sync, weather refresh and Strava sign-in work.
 *
 * Used in Settings → Sync (`features/settings/tabs/SyncTab.tsx`) below `SyncStatusSection`.
 *
 * No props. Do: update the text in `features/settings/admin/messages.ts` when a schedule changes.
 * Don't: put live status here — that belongs to the status sections.
 */
const meta = {
  title: 'Components/admin/BackgroundJobsInfo',
  component: BackgroundJobsInfo,
} satisfies Meta<typeof BackgroundJobsInfo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
