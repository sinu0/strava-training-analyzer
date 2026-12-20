import { Box, Typography } from '@mui/material';
import { fn } from 'storybook/test';

import CockpitMediaView from '@/features/workout/cockpit/CockpitMediaView';
import { buildCockpitModel } from '@/features/workout/cockpit/cockpitModel';
import { cockpitMessages } from '@/features/workout/cockpit/messages';
import { actualPower, sessionSnapshot, workoutExecution } from '@/storybook/fixtures/workout';

import type { Meta, StoryObj } from '@storybook/react-vite';

const VIEWPORTS = {
  half: { name: 'Android split 360×800', styles: { width: '360px', height: '800px' }, type: 'mobile' },
  halfLandscape: { name: 'Android split landscape 640×360', styles: { width: '640px', height: '360px' }, type: 'mobile' },
} as const;

/** Stand-in for the player: stories never load YouTube. */
const player = (
  <Box sx={{ flex: 1, display: 'grid', placeItems: 'center', minHeight: 200 }}>
    <Typography variant="h3" component="p">YouTube</Typography>
  </Box>
);

/**
 * Media mode of the trainer cockpit: the content (YouTube, a local file, a page) fills the page and the numbers sit in a compact
 * band beside it, never over it. Desktop and portrait: band under the media; short landscape: band as a right column. Meant to
 * stay usable as one half of Android split screen (≥ 360 px wide). Data: same `CockpitViewModel` as `Reference/Screens/Player`.
 */
const meta = {
  title: 'Reference/Screens/Player media',
  component: CockpitMediaView,
  parameters: { layout: 'fullscreen', route: '/workout/execution-1', viewport: { options: VIEWPORTS } },
  args: {
    model: buildCockpitModel({
      execution: workoutExecution, snapshot: sessionSnapshot, cue: null, online: true, saving: false, wakeMode: 'ACTIVE',
      recording: true, recordingDegraded: false, actualPower, locale: 'pl-PL', t: cockpitMessages.t,
    }),
    media: player, fullscreen: { active: false, onToggle: fn() },
    onLeaveMedia: fn(), onOpenDevices: fn(), onTogglePause: fn(), onSkip: fn(), onIntensity: fn(),
  },
} satisfies Meta<typeof CockpitMediaView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Riding: Story = {};

/** Phone in portrait: media on top, the band below it. */
export const Phone: Story = { globals: { viewport: { value: 'mobile2', isRotated: false } } };

/** One half of Android split screen, 360 px wide. */
export const HalfWidth: Story = { globals: { viewport: { value: 'half', isRotated: false } } };

/** Half of a landscape tablet in split screen: short and wide, the band becomes a column. */
export const HalfLandscape: Story = { globals: { viewport: { value: 'halfLandscape', isRotated: false } } };
