import { Box } from '@mui/material';

import { recentRides } from '@/storybook/fixtures/profile';

import FourWeekCyclingSummary from './FourWeekCyclingSummary';

import type { Meta, StoryObj } from '@storybook/react-vite';

const KEY = ['recentActivities', 200];

/**
 * The last four ISO weeks as a Monday–Sunday dot grid: one dot per riding day sized by moving time (the
 * longest ride of the day counts), and a bar with the weekly total. Only cycling sport types count.
 * Used by `features/profile/ProfilePage.tsx` (`<FourWeekCyclingSummary />`).
 *
 * Data: `useRecentActivities(200)` → `['recentActivities', 200]`; dates are relative to today.
 * Do: keep it a summary of real rides — an empty week shows "–", not 0 h.
 * Don't: move the cycling type list elsewhere without updating the backend mapping note.
 */
const meta = {
  title: 'Components/profile/FourWeekCyclingSummary',
  component: FourWeekCyclingSummary,
  parameters: { queryData: [[KEY, recentRides]] },
  decorators: [(Story) => <Box sx={{ maxWidth: 560 }}><Story /></Box>],
} satisfies Meta<typeof FourWeekCyclingSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Non-cycling activities are ignored. */
export const OnlyRuns: Story = {
  parameters: { queryData: [[KEY, recentRides.map((ride) => ({ ...ride, sportType: 'Run' }))]] },
};

/** No rides in the last four weeks: empty outlines and "–" totals. */
export const Empty: Story = { parameters: { queryData: [[KEY, []]] } };
