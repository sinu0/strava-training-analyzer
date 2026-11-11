import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import { Stack } from '@mui/material';

import BrandMark from './BrandMark';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Rounded tile with the accent gradient and glow: the app logo (used in `components/layout/Sidebar`
 * and `TopBar`). It is decorative (`aria-hidden`) — the visible app name next to it carries the meaning.
 *
 * - Do: use it once per chrome area, next to the app name.
 * - Do: import it directly (`@/ui/BrandMark`) in startup files, not from the `@/ui` barrel.
 * - Don't: use it as a generic icon tile — that is `IconBubble`.
 * - Don't: put text in it; the gradient is too strong for small text contrast.
 */
const meta = {
  title: 'UI/BrandMark',
  component: BrandMark,
  args: { icon: <DirectionsBikeIcon />, size: 40 },
  argTypes: { size: { control: { type: 'range', min: 24, max: 96, step: 4 } }, icon: { control: false } },
} satisfies Meta<typeof BrandMark>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
      {[32, 40, 56, 72].map((size) => <BrandMark key={size} {...args} size={size} />)}
    </Stack>
  ),
};
