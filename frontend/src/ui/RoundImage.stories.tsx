import RoundImage from './RoundImage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Illustration with its own dark background, cut to a circle so it reads as a badge in both themes.
 * Used by the 404 and error screens and by the achievement badges (`muted` = not earned yet).
 */
const meta = {
  title: 'UI/RoundImage',
  component: RoundImage,
  args: { src: '/illustrations/error-404.png', alt: '', size: 180 },
} satisfies Meta<typeof RoundImage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Muted: Story = { args: { src: '/illustrations/badge-climber.png', size: 48, muted: true } };
