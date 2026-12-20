import { Box, Typography } from '@mui/material';
import { fn } from 'storybook/test';

import HudOverlay, { HudStrip } from './HudOverlay';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Ride numbers over media (trainer cockpit, media mode): `HudOverlay` is the translucent surface for the full set,
 * `HudStrip` the folded pill with power, target, heart rate and countdown.
 *
 * - Do: place both with layout `sx` inside a `position: relative` box that holds the media.
 * - Don't: cover the media with an opaque panel — the point is that the picture stays visible.
 */
const meta = {
  title: 'UI/HudOverlay',
  component: HudStrip,
  args: {
    power: '271', powerTone: 'success', target: 'cel 273 W · w celu', targetTone: 'success', heartRate: '156', countdown: '5:48',
    'aria-label': 'Pokaż dane treningu', onClick: fn(), sx: { left: 8, right: 8, bottom: 8 },
  },
  decorators: [(Story) => (
    <Box sx={{ position: 'relative', height: 240 }}>
      <Typography variant="h2" component="p" sx={{ p: 3 }}>Film / strona pod nakładką</Typography>
      <Story />
    </Box>
  )],
} satisfies Meta<typeof HudStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Strip: Story = {};

export const BelowTarget: Story = { args: { power: '228', powerTone: 'warning', target: 'cel 273 W · za nisko', targetTone: 'warning' } };

export const Overlay: Story = {
  render: () => (
    <HudOverlay aria-label="Dane treningu" sx={{ left: 0, right: 0, bottom: 0, p: 2 }}>
      <Typography variant="h3" component="p">271 W · ♥ 156 · 5:48</Typography>
    </HudOverlay>
  ),
};
