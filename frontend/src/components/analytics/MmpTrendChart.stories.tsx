import { apiResponds } from '@/storybook/api';
import { demoMmpRange, demoWeeklyMmp, weeklyMmpKey } from '@/storybook/fixtures/analytics';

import MmpTrendChart from './MmpTrendChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Weekly best power (MMP) for 5 s, 1, 5, 20 and 60 min as lines, with toggles to pick durations.
 * Fetches via `useWeeklyMmp(from, to)` and handles loading, error and empty states itself.
 * Used by `features/profile/ProfilePage.tsx` (power section).
 *
 * Props: `from`, `to` (ISO dates). Do: keep one accent line per duration (`tokens.chart.primary`, fading with duration), no zone colours.
 * Don't: plot a week without an effort as 0 — the line connects across the gap.
 */
const meta = {
  title: 'Components/analytics/MmpTrendChart',
  component: MmpTrendChart,
  args: demoMmpRange,
  parameters: { queryData: [[weeklyMmpKey, demoWeeklyMmp]] },
  decorators: [(Story) => <div style={{ width: 720 }}><Story /></div>],
} satisfies Meta<typeof MmpTrendChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = { parameters: { queryData: [] } };

export const LoadError: Story = { parameters: { queryData: [] }, beforeEach: apiResponds('error') };

export const Empty: Story = { parameters: { queryData: [[weeklyMmpKey, []]] } };
