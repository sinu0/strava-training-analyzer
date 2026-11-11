import BoltIcon from '@mui/icons-material/Bolt';
import FavoriteIcon from '@mui/icons-material/Favorite';
import { Stack, Typography } from '@mui/material';

import { LOAD, NO_DATA, RIDE } from '@/storybook/fixtures/ui';

import Metric from './Metric';
import StatusPill from './StatusPill';

import type { Meta, StoryObj } from '@storybook/react-vite';

const TONES = ['neutral', 'primary', 'secondary', 'success', 'warning', 'error', 'info'] as const;

/**
 * One numeric figure with its unit and label — the most used value part of the app (e.g.
 * `components/training/WeeklyReviewPanel`, `features/segments/SegmentDetailPage`).
 *
 * - `readout` (default): label above value, for dense panels and grids of figures.
 * - `stat`: value first, label below, for summary rows (distance · elevation · time).
 * - `hero`: large light numeral, the single key figure of a widget. `size="display"` is for the trainer cockpit.
 *
 * Do / don't:
 * - Do: pass the unit in `unit`, not inside `value` — it is styled smaller and stays aligned.
 * - Do: use `tone` only when the value is judged (form −14 → warning); neutral numbers stay neutral.
 * - Don't: show a missing value as `0` — pass `'—'` and no unit (the app's "no data" form).
 * - Don't: build a local "big number" with Typography; use `Metric` so sizes stay consistent.
 */
const meta = {
  title: 'UI/Metric',
  component: Metric,
  args: { label: 'Normalized power', value: RIDE.normalizedPowerW, unit: 'W', variant: 'readout', align: 'left' },
  argTypes: {
    variant: { control: 'inline-radio', options: ['readout', 'stat', 'hero'] },
    size: { control: 'select', options: [undefined, 'sm', 'md', 'lg', 'xl', 'display'] },
    tone: { control: 'select', options: [undefined, ...TONES] },
    align: { control: 'inline-radio', options: ['left', 'center'] },
    icon: { control: false },
    badge: { control: false },
  },
} satisfies Meta<typeof Metric>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: (args) => (
    <Stack direction="row" useFlexGap sx={{ gap: 5, flexWrap: 'wrap', alignItems: 'flex-end' }}>
      <Metric {...args} variant="readout" />
      <Metric {...args} variant="stat" label="Distance" value={RIDE.distanceKm} unit="km" />
      <Metric {...args} variant="hero" label="Training load" value={RIDE.tss} unit="TSS" />
    </Stack>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <Stack spacing={2}>
      {(['sm', 'md', 'lg', 'xl', 'display'] as const).map((size) => (
        <Stack key={size} direction="row" spacing={2} sx={{ alignItems: 'baseline' }}>
          <Typography variant="caption" sx={{ width: 56 }}>{size}</Typography>
          <Metric {...args} variant="hero" size={size} label="Power" value="248" unit="W" />
        </Stack>
      ))}
    </Stack>
  ),
};

export const Tones: Story = {
  render: (args) => (
    <Stack direction="row" useFlexGap sx={{ gap: 4, flexWrap: 'wrap' }}>
      {TONES.map((tone) => <Metric key={tone} {...args} tone={tone} label={tone} value={LOAD.tsb} unit={undefined} icon={<BoltIcon />} />)}
    </Stack>
  ),
};

export const WithIconHintAndBadge: Story = {
  args: {
    label: 'Avg heart rate',
    value: RIDE.avgHr,
    unit: 'bpm',
    icon: <FavoriteIcon />,
    tone: 'error',
    hint: 'Max 176 bpm · Z3 for 41 min',
    badge: <StatusPill label="+4%" tone="warning" size="sm" />,
  },
};

export const Centered: Story = { args: { variant: 'hero', align: 'center', label: 'Fitness (CTL)', value: LOAD.ctl } };

export const TrainerDisplay: Story = { args: { variant: 'hero', size: 'display', label: 'Power', value: '248', unit: 'W', align: 'center' } };

/** Missing values render as "—" with no unit, never as 0. */
export const MissingData: Story = {
  render: (args) => (
    <Stack direction="row" useFlexGap sx={{ gap: 5, flexWrap: 'wrap', alignItems: 'flex-end' }}>
      <Metric {...args} variant="readout" label="Avg power" value={NO_DATA} unit={undefined} />
      <Metric {...args} variant="stat" label="Elevation" value={NO_DATA} unit={undefined} />
      <Metric {...args} variant="hero" label="HRV" value={NO_DATA} unit={undefined} hint="No overnight data from Garmin" />
    </Stack>
  ),
};
