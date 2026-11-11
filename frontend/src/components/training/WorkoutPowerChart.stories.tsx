import { Box } from '@mui/material';

import { sweetSpotSteps, workoutTemplates } from '@/storybook/fixtures/training';

import WorkoutPowerChart from './WorkoutPowerChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

// ridden power per minute for the first 40 min of the 2×20 sweet spot, slightly over target
const actual = Array.from({ length: 41 }, (_, minute) => {
  const sec = minute * 60;
  return { sec, pct: sec < 600 ? 62 : sec < 1800 ? 94 : sec < 2100 ? 55 : 91 };
});

/**
 * SVG power profile of a structured workout, bars coloured by training zone (% FTP), with tooltips.
 * Used in `WorkoutTemplateCard` (compact), `WorkoutDetailDialog`, `AddToCalendarDialog` and `CalendarDayDialog`.
 *
 * Props: `steps`, `compact` (card thumbnail), `actual` (ridden power overlay), `playheadSec`, `height`.
 * Empty `steps` renders nothing. Do take zone colours from `ZONE_COLORS_TRAINING`; don't hard-code
 * the width — it measures its container.
 */
const meta = {
  title: 'Components/training/WorkoutPowerChart',
  component: WorkoutPowerChart,
  args: { steps: sweetSpotSteps, compact: false },
  decorators: [(Story) => <Box sx={{ width: 640 }}><Story /></Box>],
} satisfies Meta<typeof WorkoutPowerChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Compact: Story = { args: { compact: true } };
export const Vo2Max: Story = { args: { steps: workoutTemplates[1]?.steps ?? [] } };
/** Live execution: ridden power overlay and a playhead at 40 min. */
export const WithActualAndPlayhead: Story = { args: { actual, playheadSec: 2400 } };
/** No steps: renders nothing. */
export const Empty: Story = { args: { steps: [] } };
