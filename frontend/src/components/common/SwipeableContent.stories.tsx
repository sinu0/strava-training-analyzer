import { Typography } from '@mui/material';
import { fn } from 'storybook/test';

import { Surface } from '@/ui';

import SwipeableContent from './SwipeableContent';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Invisible wrapper that turns a horizontal touch swipe (≥ 56 px, mostly horizontal) into
 * `onSwipeLeft` / `onSwipeRight`. Renders only its children — use touch emulation to try it.
 *
 * Used by `HealthPage` to move between tabs together with `TabsNav`.
 *
 * Key props: `onSwipeLeft` (next tab), `onSwipeRight` (previous tab), `children`.
 *
 * Do: keep a visible way to switch too (tabs). Don't: wrap content that pans horizontally
 * (zoomable charts, maps) — the gestures conflict.
 */
const meta = {
  title: 'Components/common/SwipeableContent',
  component: SwipeableContent,
  args: {
    onSwipeLeft: fn(),
    onSwipeRight: fn(),
    children: (
      <Surface>
        <Typography variant="h6">HRV</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Przesuń w lewo lub w prawo, aby zmienić zakładkę.
        </Typography>
      </Surface>
    ),
  },
} satisfies Meta<typeof SwipeableContent>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
