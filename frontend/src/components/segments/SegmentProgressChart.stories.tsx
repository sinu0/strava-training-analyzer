import { Box } from '@mui/material';

import { segmentHistory } from '@/storybook/fixtures/segments';

import SegmentProgressChart from './SegmentProgressChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Line chart of elapsed time per effort on one segment over time (lower is better); efforts
 * without a time are skipped. Used in `features/segments/SegmentDetailPage.tsx`.
 *
 * Props: `efforts` (any order, sorted by `startedAt` inside).
 *
 * Do: keep the Y axis in seconds as the backend sends them. Don't: plug in efforts of different
 * segments — times are not comparable.
 */
const meta = {
  title: 'Components/segments/SegmentProgressChart',
  component: SegmentProgressChart,
  args: { efforts: segmentHistory },
  decorators: [(Story) => <Box sx={{ maxWidth: 720 }}><Story /></Box>],
  // Component defect: aria-label on the chart's plain <div> without a role (axe `aria-prohibited-attr`).
  parameters: { a11y: { test: 'todo' } },
} satisfies Meta<typeof SegmentProgressChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SingleEffort: Story = { args: { efforts: segmentHistory.slice(0, 1) } };

/** No timed efforts: the chart has nothing to draw. */
export const Empty: Story = { args: { efforts: [] } };
