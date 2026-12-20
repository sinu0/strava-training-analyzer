import PageDots from './PageDots';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Where a slide show is: one dot per page, the current one a wider accent bar (season wrapped).
 *
 * - Do: keep it decorative; when the position matters, say it in text too ("3 / 7").
 * - Don't: use it as navigation — the dots are not buttons.
 */
const meta = {
  title: 'UI/PageDots',
  component: PageDots,
  args: { count: 7, current: 2 },
} satisfies Meta<typeof PageDots>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const First: Story = { args: { current: 0 } };
