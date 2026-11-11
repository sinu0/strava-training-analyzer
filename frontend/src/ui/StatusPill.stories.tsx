import BoltIcon from '@mui/icons-material/Bolt';
import { Stack } from '@mui/material';

import StatusPill from './StatusPill';

import type { Meta, StoryObj } from '@storybook/react-vite';


/**
 * Short status or category label. `tone` for meaning (success, warning…), `color` only for data
 * categories such as training zones. Use `soft` by default, `solid` for the single most important
 * status on a card, `outline` for secondary meta information.
 */
const meta = {
  title: 'UI/StatusPill',
  component: StatusPill,
  args: { label: 'Fresh', tone: 'success', variant: 'soft', size: 'md', dot: false },
  argTypes: {
    tone: { control: 'select', options: ['neutral', 'primary', 'secondary', 'success', 'warning', 'error', 'info'] },
    variant: { control: 'inline-radio', options: ['soft', 'solid', 'outline', 'glass'] },
    size: { control: 'inline-radio', options: ['sm', 'md'] },
  },
} satisfies Meta<typeof StatusPill>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Tones: Story = {
  render: (args) => (
    <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
      {(['neutral', 'primary', 'secondary', 'success', 'warning', 'error', 'info'] as const).map((tone) => (
        <StatusPill key={tone} {...args} label={tone} tone={tone} dot />
      ))}
    </Stack>
  ),
};

export const Variants: Story = {
  render: (args) => (
    <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
      {(['soft', 'solid', 'outline', 'glass'] as const).map((variant) => (
        <StatusPill key={variant} {...args} label={variant} variant={variant} tone="primary" />
      ))}
    </Stack>
  ),
};

export const WithIcon: Story = { args: { label: 'ERG', tone: 'primary', icon: <BoltIcon /> } };
