import SkeletonCard from './SkeletonCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Placeholder surface that keeps the layout while a card's data loads (e.g. `features/weight/WeightPage`,
 * `features/settings/tabs/AthleteTab`).
 *
 * - Do: match `height` to the real card so nothing jumps when data arrives.
 * - Do: use it inside `WidgetGrid` cells where the widgets will appear.
 * - Don't: leave it up after an error — switch to `ErrorState`.
 */
const meta = {
  title: 'UI/SkeletonCard',
  component: SkeletonCard,
  args: { title: true, lines: 3, height: 220 },
  argTypes: { lines: { control: { type: 'range', min: 0, max: 8, step: 1 } }, height: { control: { type: 'number' } } },
} satisfies Meta<typeof SkeletonCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithoutTitle: Story = { args: { title: false } };

export const Compact: Story = { args: { height: 120, lines: 1 } };

export const Tall: Story = { args: { height: 360, lines: 5 } };
