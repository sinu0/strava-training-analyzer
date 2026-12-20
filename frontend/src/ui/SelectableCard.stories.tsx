import { Stack, Typography } from '@mui/material';
import { fn } from 'storybook/test';

import { CHART } from '@/storybook/fixtures/ui';

import Metric from './Metric';
import SelectableCard from './SelectableCard';
import StatusPill from './StatusPill';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Card in a list of comparable items that reacts to hover and click — the laps of a ride. The stripe carries the
 * item's category colour (lap intensity), `record` marks the best of the set.
 *
 * - Do: keep the stripe colour from `tokens.chart.*` and repeat the category in a `StatusPill` (colour alone is not enough).
 * - Don't: use it for a single highlighted panel — that is `Panel highlight`.
 */
const meta = {
  title: 'UI/SelectableCard',
  component: SelectableCard,
  args: {
    stripe: CHART.intensity.THRESHOLD, record: false, onClick: fn(), onMouseEnter: fn(), onMouseLeave: fn(),
    children: (
      <Stack spacing={1} sx={{ px: 2, py: 1.5 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography color="text.secondary" variant="subtitle2" component="p">Lap 3</Typography>
          <StatusPill size="sm" color={CHART.intensity.THRESHOLD} label="Threshold" />
        </Stack>
        <Stack direction="row" spacing={3}>
          <Metric variant="stat" label="Time" value="8:12" />
          <Metric variant="stat" label="Power" value="286 W" />
        </Stack>
      </Stack>
    ),
  },
} satisfies Meta<typeof SelectableCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Record: Story = { args: { record: true } };
