import { recentRides } from '@/storybook/fixtures/profile';

import ProfileGallery from './ProfileGallery';

import type { Meta, StoryObj } from '@storybook/react-vite';

const KEY = ['recentActivities', 200];

/**
 * Photo grid from the recent activities (`photoUrls`), twelve per page, with a lightbox showing the
 * ride's stats and a link to the activity. Shows an empty state when no ride has photos.
 * Used by `pages/ProfilePage.tsx` (`<ProfileGallery />`).
 *
 * Data: `useRecentActivities(200)` → `['recentActivities', 200]`.
 * Do: keep media colours in `tokens.media.*` (the lightbox is always dark).
 * Don't: load full-size images eagerly — thumbnails use `loading="lazy"`.
 */
const meta = {
  title: 'Components/profile/ProfileGallery',
  component: ProfileGallery,
  // a11y todo: thumbnail alt text repeats the visible ride title in the same button (image-redundant-alt).
  parameters: { queryData: [[KEY, recentRides]], a11y: { test: 'todo' } },
} satisfies Meta<typeof ProfileGallery>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** More than one page of photos: the arrows page through the grid. */
export const ManyPhotos: Story = {
  parameters: {
    queryData: [[KEY, recentRides.map((ride) => ({ ...ride, photoUrls: ['/illustrations/home-block.jpg', '/illustrations/home-progress.jpg'] }))]],
  },
};

export const Empty: Story = {
  parameters: { queryData: [[KEY, recentRides.map((ride) => ({ ...ride, photoUrls: null }))]], a11y: { test: 'error' } },
};
