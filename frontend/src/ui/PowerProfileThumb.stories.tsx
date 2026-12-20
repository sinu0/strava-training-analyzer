import { Box } from '@mui/material';

import type { MockupCrop } from '@/storybook/reference/crops';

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
 * - Do: map `WorkoutStep`s to segments in the feature (`features/workout/chart`), not here.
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

const stairs = (from: number, to: number, n: number, sec: number): PowerProfileSegment[] => Array.from({ length: n }, (_, i) => {
  const level = from + ((to - from) * (i + 0.5)) / n;
  return { durationSec: sec / n, level, zone: level < 56 ? 'Z1' : 'Z2' };
});
const THRESHOLD_2X10: PowerProfileSegment[] = [
  ...stairs(40, 75, 8, 600), { durationSec: 600, level: 97.5, zone: 'Z4' }, { durationSec: 300, level: 72, zone: 'Z2' },
  { durationSec: 600, level: 97.5, zone: 'Z4' }, ...stairs(75, 40, 10, 600),
];

/**
 * The trainer cockpit profile (mockup `workout-player`): a fixed 0–130 % scale with a labelled axis, the playhead and the
 * ridden power over the plan.
 */
export const PlayerProfile: Story = {
  parameters: { layout: 'fullscreen', mockup: { src: 'redesign/workout-player.webp', rect: [20, 736, 1510, 124] } satisfies MockupCrop },
  globals: { viewport: { value: 'mockup' } },
  decorators: [(Story) => <Box sx={{ width: 1510 }}><Story /></Box>],
  args: {
    segments: THRESHOLD_2X10, height: 120, max: 130, ariaLabel: 'Profil treningu: Próg 2 × 10 min', progress: 852 / 2700,
    ticks: [125, 100, 75, 50, 25].map((level) => ({ level, label: `${level}%` })),
    trace: Array.from({ length: 143 }, (_, i) => ({ sec: i * 6, level: (i * 6 < 600 ? 45 + (i * 6 / 600) * 30 : 97) + Math.sin(i / 3) * 4 })),
  },
};
