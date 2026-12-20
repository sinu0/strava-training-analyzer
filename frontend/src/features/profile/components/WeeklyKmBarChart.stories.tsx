import { Box } from '@mui/material';

import { weeklySummaries } from '@/storybook/fixtures/profile';

import WeeklyKmBarChart from './WeeklyKmBarChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

const KEY = ['weeklySummaries', 12];

/**
 * Bar chart of the last twelve weeks with a distance / time / elevation toggle; the current week is
 * highlighted. Used by `features/profile/ProfilePage.tsx` (`<WeeklyKmBarChart />`).
 *
 * Data: `useWeeklySummaries(12)` → `['weeklySummaries', 12]` (newest first; the chart reverses it).
 * Do: give it a sized parent — it uses `ResponsiveContainer`. Don't: hard-code metric colours in new code;
 * prefer `tokens.chart.*`.
 */
const meta = {
  title: 'Components/profile/WeeklyKmBarChart',
  component: WeeklyKmBarChart,
  parameters: { queryData: [[KEY, weeklySummaries]] },
  decorators: [(Story) => <Box sx={{ width: 640 }}><Story /></Box>],
} satisfies Meta<typeof WeeklyKmBarChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Only three weeks of history (new account). */
export const ShortHistory: Story = { parameters: { queryData: [[KEY, weeklySummaries.slice(0, 3)]] } };

export const Empty: Story = { parameters: { queryData: [[KEY, []]] } };
