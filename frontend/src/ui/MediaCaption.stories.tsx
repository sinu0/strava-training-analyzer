import { Box, Button } from '@mui/material';

import { HERO_IMAGE } from '@/storybook/fixtures/ui';

import GlassStat from './GlassStat';
import MediaCaption from './MediaCaption';
import PageDots from './PageDots';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Caption band pinned to the bottom of a full-screen photo — the lightbox of `components/profile/ProfileGallery`.
 * `PageDots` is the decorative page indicator under a paged photo grid.
 *
 * - Do: put the photo's figures in as `GlassStat`s and one `Button` as the `action`.
 * - Do: place it inside a `position: relative` box that holds the photo.
 * - Don't: use `PageDots` alone — it is hidden from assistive tech, so keep real previous/next controls.
 */
const meta = {
  title: 'UI/MediaCaption',
  component: MediaCaption,
  args: { title: 'Morning ride to the lake', subtitle: '14.12.2026, 08:12' },
  decorators: [(Story) => (
    <Box sx={{ position: 'relative', height: 420, overflow: 'hidden' }}>
      <Box component="img" src={HERO_IMAGE.src} alt={HERO_IMAGE.alt} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      <Story />
    </Box>
  )],
} satisfies Meta<typeof MediaCaption>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  args: {
    action: <Button variant="contained" size="small">Open activity</Button>,
    children: (
      <>
        <GlassStat label="Distance" value="42.3 km" />
        <GlassStat label="Time" value="1:32:10" />
        <GlassStat label="Avg power" value="198 W" />
      </>
    ),
  },
};

export const TitleOnly: Story = { args: { subtitle: undefined } };

export const Dots: Story = {
  render: () => <Box sx={{ position: 'absolute', inset: 'auto 0 16px 0' }}><PageDots count={5} current={1} /></Box>,
};
