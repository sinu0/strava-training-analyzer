import { Box } from '@mui/material';

import { weightGoal, weightHistory } from '@/storybook/fixtures/weight';

import WeightChart from './WeightChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Weight-over-time line chart (Recharts in `ChartFrame`) with an optional goal reference line.
 * Used on `pages/WeightPage.tsx`; one accent line (`tokens.chart.primary`), goal line in the quiet tick colour.
 *
 * Props: `history` (oldest first), `goal` (`null` hides the goal line). Empty history shows the
 * frame's empty state. Do use `useChartVisuals()` for styling; don't add a second axis here.
 */
const meta = {
  title: 'Components/weight/WeightChart',
  component: WeightChart,
  args: { history: weightHistory, goal: weightGoal },
  decorators: [(Story) => <Box sx={{ width: 800 }}><Story /></Box>],
} satisfies Meta<typeof WeightChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithoutGoal: Story = { args: { goal: null } };
export const Empty: Story = { args: { history: [], goal: null } };
