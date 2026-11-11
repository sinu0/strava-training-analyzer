import { Box, Stack } from '@mui/material';

import { workoutSegments } from '@/storybook/fixtures/ui';

import ProgressTrack from './ProgressTrack';
import { useTokens } from './tokens';

import type { Meta, StoryObj } from '@storybook/react-vite';

const TONES = ['neutral', 'primary', 'secondary', 'success', 'warning', 'error', 'info'] as const;

/**
 * Thin rounded track in three modes (used by `features/workout/cockpit/StepCard` and
 * `components/today/TrainingVisualizations`):
 * - `bar`: filled progress (step progress, weekly goal) — announced as a `progressbar`.
 * - `marker`: a dot on a neutral scale (form −30…+30) — pass the position as 0–100.
 * - `segments`: coloured background segments (workout profile by zone), optionally with a bar on top.
 *
 * Do / don't:
 * - Do: always give `ariaLabel`; add `valueLabel` when the exact number matters.
 * - Do: take zone colours from `tokens.chart.zone` and pass them as `color`/`segments`.
 * - Don't: pass raw values outside 0–100 expecting a scale — convert first (it clamps).
 * - Don't: show a 0% bar for unknown progress — hide the track or say "—".
 */
const meta = {
  title: 'UI/ProgressTrack',
  component: ProgressTrack,
  args: { value: 62, tone: 'primary', size: 'sm', mode: 'bar', ariaLabel: 'Step progress', label: 'Step 4 of 9 · 265 W', valueLabel: '7:26 / 12:00' },
  argTypes: {
    value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
    tone: { control: 'select', options: TONES },
    color: { control: 'color' },
    size: { control: 'inline-radio', options: ['xs', 'sm', 'md'] },
    mode: { control: 'inline-radio', options: ['bar', 'marker'] },
  },
  decorators: [(Story) => <Box sx={{ maxWidth: 420 }}><Story /></Box>],
} satisfies Meta<typeof ProgressTrack>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <Stack spacing={2}>
      {(['xs', 'sm', 'md'] as const).map((size) => <ProgressTrack key={size} {...args} size={size} label={size} />)}
    </Stack>
  ),
};

export const Tones: Story = {
  render: (args) => (
    <Stack spacing={1.5}>
      {TONES.map((tone) => <ProgressTrack key={tone} {...args} tone={tone} label={tone} valueLabel={`${args.value}%`} ariaLabel={`${tone} progress`} />)}
    </Stack>
  ),
};

export const Empty: Story = { args: { value: 0, label: 'Weekly goal', valueLabel: '0 / 420 TSS', ariaLabel: 'Weekly goal' } };

export const Complete: Story = { args: { value: 100, tone: 'success', label: 'Weekly goal', valueLabel: '432 / 420 TSS', ariaLabel: 'Weekly goal' } };

export const Marker: Story = {
  args: { mode: 'marker', value: 27, tone: 'warning', size: 'md', label: 'Form (TSB)', valueLabel: '−14.2', scale: ['Fatigue −30', 'Fresh +30'], ariaLabel: 'Form −14.2 on a scale from −30 to +30' },
};

export const ZoneSegments: Story = {
  render: function Render(args) {
    return <ProgressTrack {...args} value={40} segments={workoutSegments(useTokens())} label="Sweet spot 3×12" valueLabel="36 / 90 min" ariaLabel="Workout progress" />;
  },
};

export const ZoneSegmentsMarker: Story = {
  render: function Render(args) {
    return <ProgressTrack {...args} mode="marker" size="md" value={40} segments={workoutSegments(useTokens())} label={undefined} valueLabel={undefined} ariaLabel="Current position in the workout" />;
  },
};

export const ExplicitZoneColour: Story = {
  render: function Render(args) {
    return <ProgressTrack {...args} color={useTokens().chart.zone.Z5} label="Time in Z5" valueLabel="12 min" ariaLabel="Time in zone 5" value={35} />;
  },
};
