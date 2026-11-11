import { Box } from '@mui/material';

import PowerProfileThumb, { type PowerProfileSegment } from './PowerProfileThumb';

import type { Meta, StoryObj } from '@storybook/react-vite';

const TEMPO_2X20: PowerProfileSegment[] = [
  { durationSec: 180, level: 0.45, zone: 'Z1' }, { durationSec: 180, level: 0.55, zone: 'Z1' }, { durationSec: 240, level: 0.65, zone: 'Z2' },
  { durationSec: 1200, level: 0.85, zone: 'Z3' }, { durationSec: 600, level: 0.6, zone: 'Z2' },
  { durationSec: 1200, level: 0.85, zone: 'Z3' }, { durationSec: 300, level: 0.55, zone: 'Z1' }, { durationSec: 300, level: 0.45, zone: 'Z1' },
];

const SWEET_SPOT_3X15: PowerProfileSegment[] = [
  { durationSec: 600, level: 0.55, zone: 'Z1' },
  ...[0, 1, 2].flatMap((): PowerProfileSegment[] => [
    { durationSec: 900, level: 0.9, zone: 'Z3' }, { durationSec: 120, level: 0.5, zone: 'Z1' }, { durationSec: 30, level: 1.2, zone: 'Z6' },
  ]),
  { durationSec: 600, level: 0.5, zone: 'Z1' },
];

/**
 * Compact workout power profile — bar width is duration, height is intensity, colour is the power zone.
 * Zone colours appear only here (and in other power profiles), never as UI accents.
 *
 * - Do: map `WorkoutStep`s to segments in the feature (`components/training`), not here.
 * - Do: name the workout in `ariaLabel`.
 */
const meta = {
  title: 'UI/PowerProfileThumb',
  component: PowerProfileThumb,
  args: { segments: TEMPO_2X20, height: 56, ariaLabel: 'Tempo 2×20, 75 min' },
  argTypes: { height: { control: { type: 'range', min: 24, max: 120, step: 4 } } },
  decorators: [(Story) => <Box sx={{ maxWidth: 360 }}><Story /></Box>],
} satisfies Meta<typeof PowerProfileThumb>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SweetSpot: Story = { args: { segments: SWEET_SPOT_3X15, ariaLabel: 'Sweet Spot 3×15, 90 min' } };

export const Tall: Story = { args: { height: 96 } };
