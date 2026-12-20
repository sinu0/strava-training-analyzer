import { Stack } from '@mui/material';

import DayDot from './DayDot';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * One day of a dot calendar — the four-week summary of `features/profile/components/FourWeekCyclingSummary`:
 * the disc grows with the day's training time, a rest day is a small hollow ring.
 *
 * - Do: scale `radius` between a fixed minimum and maximum across the whole calendar, not per week.
 * - Do: put the day's name and time on the wrapping cell (`title`), the dot itself is decorative.
 */
const meta = {
  title: 'UI/DayDot',
  component: DayDot,
  args: { radius: 10, filled: true },
  argTypes: { radius: { control: { type: 'range', min: 4, max: 15 } } },
} satisfies Meta<typeof DayDot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Week: Story = {
  render: () => (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      {[5, 0, 12, 8, 0, 15, 4].map((radius, day) => (
        <DayDot key={['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'][day]} radius={radius || 4} filled={radius > 0} />
      ))}
    </Stack>
  ),
};
