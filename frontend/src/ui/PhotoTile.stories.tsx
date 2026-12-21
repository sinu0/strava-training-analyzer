import { Box } from '@mui/material';

import { HERO_IMAGE, HERO_IMAGE_ROUTES, noop } from '@/storybook/fixtures/ui';

import PhotoTile from './PhotoTile';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Square photo thumbnail that opens a lightbox — the grid of `features/profile/components/ProfileGallery`.
 *
 * - Do: give it an `aria-label` that says what opens ("Open photo: …"); the label must contain the caption text (WCAG 2.5.3).
 * - Do: lay tiles out in a CSS grid (`repeat(auto-fill, minmax(150px, 1fr))`).
 * - Don't: use it for a decorative image — it is a button.
 */
const meta = {
  title: 'UI/PhotoTile',
  component: PhotoTile,
  args: { src: HERO_IMAGE.src, caption: 'Morning ride to the lake', 'aria-label': 'Open photo: Morning ride to the lake', onClick: noop },
  decorators: [(Story) => <Box sx={{ width: 180 }}><Story /></Box>],
} satisfies Meta<typeof PhotoTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const LongCaption: Story = { args: { caption: 'Very long ride name that does not fit on one line of the tile', 'aria-label': 'Open photo: Very long ride name that does not fit on one line of the tile', src: HERO_IMAGE_ROUTES.src } };
