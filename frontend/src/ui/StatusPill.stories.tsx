import BoltIcon from '@mui/icons-material/Bolt';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import { Box, Stack } from '@mui/material';

import MediaBackdrop from '@/storybook/fixtures/MediaBackdrop';

import StatusPill from './StatusPill';
import { useTokens } from './tokens';

import type { Meta, StoryObj } from '@storybook/react-vite';


/**
 * Short status or category label. `tone` for meaning (success, warning…), `color` only for data
 * categories such as training zones. Use `soft` by default (status chips: tinted with a coloured outline),
 * `solid` for the selected filter or the single most important status on a card, `outline` for tags and
 * secondary meta information. Missing data is a `neutral` chip with a dot, never a warning.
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

/** The sheet's "Chipy": selected filter + tags, then statuses with an icon or a dot. */
export const SheetChips: Story = {
  render: () => (
    <Stack useFlexGap sx={{ gap: 1.5 }}>
      <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
        <StatusPill label="All" tone="primary" variant="solid" />
        <StatusPill label="Tempo" tone="primary" variant="outline" />
        <StatusPill label="Sweet Spot" tone="primary" variant="outline" />
      </Stack>
      <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
        <StatusPill label="Completed" tone="success" icon={<CheckCircleOutlinedIcon />} />
        <StatusPill label="Planned" tone="info" dot />
        <StatusPill label="No data" tone="neutral" dot />
      </Stack>
    </Stack>
  ),
};

export const WithIcon: Story = { args: { label: 'ERG', tone: 'primary', icon: <BoltIcon /> } };

export const Sizes: Story = {
  render: (args) => (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <StatusPill {...args} size="sm" label="sm" />
      <StatusPill {...args} size="md" label="md" />
    </Stack>
  ),
};

export const Eyebrow: Story = { args: { label: 'Recommendation of the day', eyebrow: true, tone: 'primary' } };

/** `color` for data categories: training zones from `tokens.chart.zone`. */
export const ZoneColours: Story = {
  render: function Render(args) {
    const zones = useTokens().chart.zone;
    return (
      <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
        {Object.entries(zones).map(([zone, color]) => <StatusPill key={zone} {...args} label={zone} color={color} dot />)}
      </Stack>
    );
  },
};

export const GlassOverPhoto: Story = {
  args: { label: 'Today’s session', variant: 'glass', eyebrow: true },
  decorators: [(Story) => <MediaBackdrop><Story /></MediaBackdrop>],
};

/** Long labels truncate with an ellipsis; `title` keeps the full text available. */
export const Truncated: Story = {
  args: { label: 'Synced from Strava 5 minutes ago via webhook', title: 'Synced from Strava 5 minutes ago via webhook' },
  decorators: [(Story) => <Box sx={{ maxWidth: 160 }}><Story /></Box>],
};
