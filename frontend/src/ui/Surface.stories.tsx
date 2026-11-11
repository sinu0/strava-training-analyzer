import { Stack, Typography } from '@mui/material';

import MediaBackdrop from '@/storybook/fixtures/MediaBackdrop';
import { getAppThemeTokens } from '@/theme/theme';

import Surface from './Surface';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The single card surface of the app — every widget, panel and hero sits on it, so radius, border,
 * shadow and padding change in one place (e.g. `components/activity/LapsTab`,
 * `components/dashboard/EditableDashboard`). `Card`/`Paper` are reserved for `src/ui`.
 *
 * - `default`: standard card. `accent`: the one highlighted card of a screen (today's session).
 *   `muted`: a panel inside a card (no shadow). `glass`: over photography. `outlined`: optional/empty slots.
 * - Do: use `interactive` only when the whole surface navigates (and make it a link/button).
 * - Do: prefer `Widget` when the card has a title — it adds the standard header.
 * - Don't: stack `default` inside `default`; use `muted` for the inner panel.
 */
const meta = {
  title: 'UI/Surface',
  component: Surface,
  args: { variant: 'default', padding: 'md', radius: 'card', interactive: false, children: <Typography>Weekly volume · 7 h 40 min · 412 TSS</Typography> },
  argTypes: {
    variant: { control: 'inline-radio', options: ['default', 'accent', 'muted', 'glass', 'outlined'] },
    padding: { control: 'inline-radio', options: ['none', 'sm', 'md'] },
    radius: { control: 'inline-radio', options: ['panel', 'card', 'hero'] },
    children: { control: false },
  },
} satisfies Meta<typeof Surface>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: (args) => (
    <Stack spacing={2}>
      {(['default', 'accent', 'muted', 'outlined'] as const).map((variant) => (
        <Surface key={variant} {...args} variant={variant}><Typography>{variant}</Typography></Surface>
      ))}
    </Stack>
  ),
};

export const Glass: Story = {
  args: { variant: 'glass', children: <Typography sx={(theme) => ({ color: getAppThemeTokens(theme).media.ink })}>Glass over a photo</Typography> },
  decorators: [(Story) => <MediaBackdrop><Story /></MediaBackdrop>],
};

export const Paddings: Story = {
  render: (args) => (
    <Stack spacing={2}>
      {(['none', 'sm', 'md'] as const).map((padding) => <Surface key={padding} {...args} padding={padding}><Typography>padding: {padding}</Typography></Surface>)}
    </Stack>
  ),
};

export const Radii: Story = {
  render: (args) => (
    <Stack spacing={2}>
      {(['panel', 'card', 'hero'] as const).map((radius) => <Surface key={radius} {...args} radius={radius}><Typography>radius: {radius}</Typography></Surface>)}
    </Stack>
  ),
};

export const Interactive: Story = {
  args: { interactive: true, role: 'button', tabIndex: 0, 'aria-label': 'Open weekly volume', children: <Typography>Hover or focus me</Typography> },
};

export const NestedMuted: Story = {
  render: (args) => (
    <Surface {...args}>
      <Typography variant="subtitle1">Last ride</Typography>
      <Surface variant="muted" padding="sm" sx={{ mt: 2 }}><Typography>Inner panel: 57.5 km · 84 TSS</Typography></Surface>
    </Surface>
  ),
};
