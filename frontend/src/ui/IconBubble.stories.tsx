import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import FavoriteIcon from '@mui/icons-material/Favorite';
import { Stack, Typography } from '@mui/material';

import MediaBackdrop from '@/storybook/fixtures/MediaBackdrop';

import IconBubble from './IconBubble';

import type { Meta, StoryObj } from '@storybook/react-vite';

const TONES = ['neutral', 'primary', 'secondary', 'success', 'warning', 'error', 'info'] as const;

/**
 * Circular icon holder. `WidgetHeader`, `StatRow` and `EmptyState` use it; screens use it directly for
 * device/sensor rows (e.g. `features/workout/cockpit/DeviceSheet`).
 *
 * - Do: keep `neutral` for headers (the quiet reference look); use a `tone` only when the colour means something.
 * - Do: use `solid` for one emphasised state (connected device), `glass` only over photography.
 * - Do: set `decorative={false}` when the bubble holds meaningful content (a spinner with a label).
 * - Don't: use it as a button — use `RoundAction variant="bubble"`.
 */
const meta = {
  title: 'UI/IconBubble',
  component: IconBubble,
  args: { children: <DirectionsBikeIcon />, size: 'md', tone: 'neutral', variant: 'soft', decorative: true },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    tone: { control: 'select', options: TONES },
    variant: { control: 'inline-radio', options: ['soft', 'solid', 'glass'] },
    children: { control: false },
  },
} satisfies Meta<typeof IconBubble>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      {(['sm', 'md', 'lg'] as const).map((size) => <IconBubble key={size} {...args} size={size} />)}
    </Stack>
  ),
};

export const TonesSoftAndSolid: Story = {
  render: (args) => (
    <Stack spacing={1.5}>
      {(['soft', 'solid'] as const).map((variant) => (
        <Stack key={variant} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Typography variant="caption" sx={{ width: 40 }}>{variant}</Typography>
          {TONES.map((tone) => <IconBubble key={tone} {...args} tone={tone} variant={variant}><FavoriteIcon /></IconBubble>)}
        </Stack>
      ))}
    </Stack>
  ),
};

export const Glass: Story = {
  args: { variant: 'glass' },
  decorators: [(Story) => <MediaBackdrop><Story /></MediaBackdrop>],
};
