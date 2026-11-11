import { Box, Grid } from '@mui/material';

import { weightGoal, weightHistory } from '@/storybook/fixtures/weight';

import WeightChart from './WeightChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Weight-over-time line chart (Recharts in `ChartFrame`) with an optional goal reference line.
 * Used on `pages/WeightPage.tsx`. Renders a full-width `Grid` item.
 *
 * Props: `history` (oldest first), `goal` (`null` hides the goal line). Empty history shows the
 * frame's empty state. Do use `getChartVisuals(theme)` for styling; don't add a second axis here.
 */
const meta = {
  title: 'Components/weight/WeightChart',
  component: WeightChart,
  args: { history: weightHistory, goal: weightGoal },
  decorators: [(Story) => <Box sx={{ width: 800 }}><Grid container><Story /></Grid></Box>],
} satisfies Meta<typeof WeightChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithoutGoal: Story = { args: { goal: null } };
// a11y todo: heading-order — ChartFrame empty-state title is an h6 (component defect)
export const Empty: Story = { args: { history: [], goal: null }, parameters: { a11y: { test: 'todo' } } };
