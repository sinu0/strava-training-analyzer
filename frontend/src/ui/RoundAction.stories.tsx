import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseIcon from '@mui/icons-material/Close';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import { Box, Stack } from '@mui/material';

import MediaBackdrop from '@/storybook/fixtures/MediaBackdrop';
import type { MockupCrop } from '@/storybook/reference/crops';

import RoundAction from './RoundAction';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Circular call-to-action: the "↗" disc of hero cards and the play/pause buttons of the trainer cockpit
 * (`features/workout/cockpit/CockpitView`). Icon-only, so `aria-label` is required.
 *
 * - `media`: white disc over photography (hero cards). `accent`: the one primary action of a screen
 *   (start workout). `bubble`: quiet secondary action (more, skip). `outline`: icon action in a row of
 *   buttons (favourite, more) — `size="md"` matches the button height. `overlay` (`size="sm"`): close / previous /
 *   next over a photo lightbox or a story slide.
 * - Do: use `xxl` (or `xl` on a phone) only for the pause/play of the trainer cockpit.
 * - Don't: put two `accent` discs next to each other — demote the second to `bubble`.
 * - Don't: use it for text actions; use a `Button`.
 */
const meta = {
  title: 'UI/RoundAction',
  component: RoundAction,
  args: { 'aria-label': 'Open the plan', variant: 'accent', size: 'lg', disabled: false },
  argTypes: {
    variant: { control: 'inline-radio', options: ['media', 'accent', 'bubble', 'outline', 'accentOutline', 'overlay'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg', 'xl', 'xxl'] },
    icon: { control: false },
    onClick: { action: 'click' },
  },
} satisfies Meta<typeof RoundAction>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      {(['md', 'lg', 'xl'] as const).map((size) => <RoundAction key={size} {...args} size={size} aria-label={`Start (${size})`} icon={<PlayArrowIcon />} />)}
    </Stack>
  ),
};

export const CockpitControls: Story = {
  render: () => (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      <RoundAction aria-label="More options" variant="bubble" size="md" icon={<MoreHorizIcon />} />
      <RoundAction aria-label="Pause workout" variant="accent" size="xl" icon={<PauseIcon />} />
      <RoundAction aria-label="Skip step" variant="bubble" size="md" />
    </Stack>
  ),
};

/** Sheet "Ikonowy": bordered icon actions beside a primary and an outline button. */
export const OutlineIconActions: Story = {
  render: () => (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
      <RoundAction aria-label="Add to favourites" variant="outline" size="md" icon={<StarBorderIcon />} />
      <RoundAction aria-label="More options" variant="outline" size="md" icon={<MoreHorizIcon />} />
    </Stack>
  ),
};

export const Media: Story = {
  args: { variant: 'media' },
  decorators: [(Story) => <MediaBackdrop><Story /></MediaBackdrop>],
};

export const Disabled: Story = { args: { disabled: true, 'aria-label': 'Start workout (no trainer connected)', icon: <PlayArrowIcon /> } };

/** The cockpit's pause (mockup `workout-player`): the largest disc, hit and read from the saddle. */
export const CockpitPause: Story = {
  parameters: { mockup: { src: 'redesign/workout-player.webp', rect: [724, 874, 98, 98] } satisfies MockupCrop },
  args: { 'aria-label': 'Pauza', variant: 'accent', size: 'xxl', icon: <PauseIcon /> },
  render: (args) => <Box sx={{ width: 98, height: 98, display: 'grid', placeItems: 'center' }}><RoundAction {...args} /></Box>,
};

/** Over a photo or a story slide: close, previous and next (a disabled one dims). */
export const Overlay: Story = {
  render: () => (
    <MediaBackdrop>
      <RoundAction aria-label="Close" variant="overlay" size="sm" icon={<CloseIcon />} />
      <RoundAction aria-label="Previous photo" variant="overlay" size="sm" icon={<ChevronLeftIcon />} disabled />
      <RoundAction aria-label="Next photo" variant="overlay" icon={<ChevronRightIcon />} />
    </MediaBackdrop>
  ),
};
