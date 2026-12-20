import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import LoopRoundedIcon from '@mui/icons-material/LoopRounded';
import { Box, Stack } from '@mui/material';

import type { MockupCrop } from '@/storybook/reference/crops';

import PlayerReadout from './PlayerReadout';
import StatusPill from './StatusPill';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * A live figure of the workout player. `size="sheet"` (default) is the strip of sheet 2 "Odtwarzacz treningu";
 * `size="hud"` is the trainer cockpit (mockup `workout-player`): numbers sized on the shorter screen side to read from
 * 1–2 m, a quieter `unit` and a `hint` line (averages, the target chip).
 *
 * - Do: `emphasis="primary"` only for the controlled figure (power); `tone` when the colour means something (heart rate,
 *   power off target).
 * - Do: pass the number and the unit separately in the HUD, so the number reads on its own.
 */
const meta = {
  title: 'UI/PlayerReadout',
  component: PlayerReadout,
  parameters: { layout: 'fullscreen', mockup: { src: 'redesign/workout-player.webp', rect: [455, 88, 300, 180] } satisfies MockupCrop },
  globals: { viewport: { value: 'mockup' } },
  args: {
    size: 'hud', emphasis: 'primary', icon: <BoltRoundedIcon />, label: 'Moc', value: '271', unit: 'W',
    hint: <Stack sx={{ alignItems: 'center' }}><StatusPill variant="outline" tone="success" label="cel 273 W · w celu" /></Stack>,
  },
  decorators: [(Story) => <Box sx={{ width: 300, display: 'flex', justifyContent: 'center' }}><Story /></Box>],
} satisfies Meta<typeof PlayerReadout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Hud: Story = {};

/** The secondary HUD figures: cadence in white, heart rate in its tone, each with its averages. */
export const HudSecondary: Story = {
  parameters: { mockup: { src: 'redesign/workout-player.webp', rect: [100, 88, 1050, 180] } satisfies MockupCrop },
  decorators: [(Story) => <Box sx={{ width: 1050 }}><Story /></Box>],
  render: () => (
    <Stack direction="row" sx={{ justifyContent: 'space-around' }}>
      <PlayerReadout size="hud" icon={<LoopRoundedIcon />} label="Kadencja" value="91" unit="rpm" hint="śr. 91" />
      <PlayerReadout size="hud" tone="error" icon={<FavoriteRoundedIcon />} label="Tętno" value="156" unit="bpm" hint="śr. 151 · maks 162" />
    </Stack>
  ),
};

/** Below target: the power reads in the warning tone. */
export const HudOffTarget: Story = {
  args: { value: '238', tone: 'warning', hint: <Stack sx={{ alignItems: 'center' }}><StatusPill variant="outline" tone="warning" label="cel 273 W · poniżej celu" /></Stack> },
};

/** The sheet 2 player strip figure (default size). */
export const Sheet: Story = {
  parameters: { mockup: undefined },
  args: { size: 'sheet', value: '278 W', unit: undefined, hint: undefined, target: <StatusPill variant="outline" tone="primary" label="Cel: 280 W ±5 %" /> },
};
