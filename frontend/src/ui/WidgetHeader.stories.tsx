import BoltIcon from '@mui/icons-material/Bolt';
import { Box } from '@mui/material';

import ProgressTrack from './ProgressTrack';
import StatusPill from './StatusPill';
import WidgetHeader from './WidgetHeader';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Icon bubble + title (+ subtitle) on the left, one action slot on the right. Rendered by `Widget` and
 * `ChartFrame` from their `title`/`icon`/`action` props; use it directly only for a custom surface.
 *
 * - Do: keep titles short — they clamp to two lines (the full text stays in the `title` tooltip).
 * - Do: tint the icon (`iconTone`) only when it carries status; neutral is the default look.
 * - Don't: put more than one control in `action`.
 * - Don't: skip heading levels — choose `component` to fit the page outline.
 */
const meta = {
  title: 'UI/WidgetHeader',
  component: WidgetHeader,
  args: { title: 'Workout', subtitle: 'Sweet spot 3×12', icon: <BoltIcon />, component: 'h2' },
  argTypes: {
    iconTone: { control: 'select', options: [undefined, 'neutral', 'primary', 'secondary', 'success', 'warning', 'error', 'info'] },
    component: { control: 'inline-radio', options: ['h2', 'h3', 'h4', 'div'] },
    icon: { control: false },
    action: { control: false },
  },
} satisfies Meta<typeof WidgetHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithPillAction: Story = { args: { iconTone: 'primary', action: <StatusPill label="ERG" tone="primary" dot /> } };

export const WithProgressAction: Story = {
  args: { action: <Box sx={{ width: 110 }}><ProgressTrack value={24} size="xs" ariaLabel="Weekly goal" valueLabel="2.32 h" /></Box> },
};

export const LongTitle: Story = {
  args: { title: 'Threshold progression with over-unders and a long cool-down after the final block of the day', subtitle: undefined },
  decorators: [(Story) => <Box sx={{ maxWidth: 320 }}><Story /></Box>],
};

export const TitleOnly: Story = { args: { subtitle: undefined, icon: undefined } };
