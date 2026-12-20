import { streakCalendar, streakStats } from '@/storybook/fixtures/profile';

import StreakHeatmap from './StreakHeatmap';

import type { Meta, StoryObj } from '@storybook/react-vite';

const YEAR = new Date().getFullYear();

/**
 * GitHub-style activity heatmap for the current year (levels 0–4 from `tokens.chart.heatmap`) with the
 * current streak, longest streak and active days above it. Renders nothing until both queries have data.
 * Used by `features/profile/ProfilePage.tsx` (`<StreakHeatmap />`).
 *
 * Data: `useStreakCalendar(year)` → `['streak-calendar', year]`, `useStreakStats` → `['streak-stats']`.
 * Do: keep colours in `tokens.chart.heatmap`. Don't: render a fake zero calendar while data is missing.
 */
const meta = {
  title: 'Components/profile/StreakHeatmap',
  component: StreakHeatmap,
  parameters: {
    queryData: [
      [['streak-calendar', YEAR], streakCalendar(YEAR)],
      [['streak-stats'], streakStats],
    ],
  },
} satisfies Meta<typeof StreakHeatmap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** A year without rides: all cells at level 0, zero counters. */
export const NoActivity: Story = {
  parameters: {
    queryData: [
      [['streak-calendar', YEAR], { ...streakCalendar(YEAR), weeks: streakCalendar(YEAR).weeks.map((w) => ({ days: w.days.map((d) => ({ ...d, level: 0 })) })) }],
      [['streak-stats'], { currentStreak: 0, longestStreak: 0, totalActiveDays: 0 }],
    ],
  },
};

