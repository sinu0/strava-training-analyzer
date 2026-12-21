import { Box } from '@mui/material';

import LoadBars from './LoadBars';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Column bars on a baseline: `neutral` = week load in the Plan calendar header (the current week in the accent, captions
 * under the bars); `info` = daily planned TSS inside a scenario week tile. A zero value shows a stub, not an empty gap.
 *
 * Do: name the values in `ariaLabel`. Don't: use it for a time series with an axis (`ChartFrame`).
 */
const meta = {
  title: 'UI/LoadBars',
  component: LoadBars,
  args: {
    ariaLabel: 'TSS w ostatnich 6 tygodniach: 420, 480, 455, 510, 540, 583',
    bars: [
      { value: 420, label: '6 paź' }, { value: 480, label: '13 paź' }, { value: 455, label: '20 paź' },
      { value: 510, label: '27 paź' }, { value: 540, label: '3 lis' }, { value: 583, label: '10 lis', current: true },
    ],
  },
  decorators: [(Story) => <Box sx={{ maxWidth: 380 }}><Story /></Box>],
} satisfies Meta<typeof LoadBars>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WeekLoad: Story = {};
export const DailyTss: Story = {
  args: { tone: 'info', height: 32, ariaLabel: 'Zaplanowane TSS: 0, 82, 0, 88, 0, 105, 40', bars: [0, 82, 0, 88, 0, 105, 40].map((value) => ({ value })) },
};
export const AllZero: Story = { args: { ariaLabel: 'Brak obciążenia', bars: [0, 0, 0, 0].map((value) => ({ value })) } };

/** A week holding a ride without TSS: its value is a lower bound, shown with a dashed cap. */
export const PartialWeek: Story = {
  args: { bars: [{ value: 320, label: '19 paź' }, { value: 410, label: '26 paź', partial: true }, { value: 380, label: '2 lis' }, { value: 455, label: '9 lis', current: true }] },
};
