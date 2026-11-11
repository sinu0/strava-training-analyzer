import { Stack } from '@mui/material';

import { CHART, DAILY_TSS, LOAD, NO_DATA } from '@/storybook/fixtures/ui';

import { DotMatrixChart, DotMatrixRow } from './DotMatrix';
import { useTokens } from './tokens';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Dot charts from the reference "Training" card. `DotMatrixChart` is a column chart of dots for a short
 * series (daily TSS, workout steps); `DotMatrixRow` (see *UI/DotMatrixRow*) is a one-line gauge for a
 * single current value. Used in `components/today/TrainingVisualizations`.
 *
 * - Do: keep it to short series (7–30 columns); use Recharts in a `ChartFrame` for anything longer.
 * - Do: give a meaningful `ariaLabel` — the chart is one image to screen readers.
 * - Do: use per-column `color` only for data categories (zones), from `tokens.chart.zone`.
 * - Don't: use it where exact values matter; it is a glanceable shape, not a readout.
 */
const meta = {
  title: 'UI/DotMatrixChart',
  component: DotMatrixChart,
  args: {
    columns: DAILY_TSS,
    rows: 7,
    color: CHART.secondary,
    ariaLabel: 'Daily TSS for the last 14 days, peak 142',
    axis: ['28 Oct', '4 Nov', 'Today'],
    dotSize: 14,
  },
  argTypes: {
    color: { control: 'color' },
    rows: { control: { type: 'range', min: 3, max: 12, step: 1 } },
    dotSize: { control: { type: 'range', min: 6, max: 24, step: 1 } },
    activeId: { control: 'select', options: [undefined, ...DAILY_TSS.map((column) => column.id)] },
  },
} satisfies Meta<typeof DotMatrixChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ActiveColumn: Story = { args: { activeId: 'd12' } };

export const ZoneColouredColumns: Story = {
  render: function Render(args) {
    const zone = useTokens().chart.zone;
    const steps = [
      { id: 's1', value: 2, color: zone.Z2, label: 'Warm-up Z2' },
      { id: 's2', value: 4, color: zone.Z4, label: 'Sweet spot Z4' },
      { id: 's3', value: 1, color: zone.Z1, label: 'Recovery Z1' },
      { id: 's4', value: 4, color: zone.Z4, label: 'Sweet spot Z4' },
      { id: 's5', value: 1, color: zone.Z1, label: 'Recovery Z1' },
      { id: 's6', value: 5, color: zone.Z5, label: 'VO2max Z5' },
      { id: 's7', value: 2, color: zone.Z2, label: 'Cool-down Z2' },
    ];
    return <DotMatrixChart {...args} columns={steps} max={5} axis={undefined} ariaLabel="Workout steps by zone" />;
  },
};

/** All-zero data: only the base row of empty dots is drawn. */
export const AllZero: Story = {
  args: { columns: DAILY_TSS.map((column) => ({ ...column, value: 0 })), ariaLabel: 'No training load in the last 14 days' },
};

export const Empty: Story = { args: { columns: [], axis: undefined, ariaLabel: 'No data' } };

/** `DotMatrixRow`: compact gauge rows, as on the Today load card. */
export const Rows: Story = {
  render: function Render() {
    const tokens = useTokens();
    return (
      <Stack spacing={1} sx={{ maxWidth: 360 }}>
        <DotMatrixRow label="CTL" valueLabel={LOAD.ctl} filled={9} color={tokens.chart.pmc.CTL} />
        <DotMatrixRow label="ATL" valueLabel={LOAD.atl} filled={12} color={tokens.chart.pmc.ATL} />
        <DotMatrixRow label="TSB" valueLabel={LOAD.tsb} filled={6} color={tokens.status.warning} />
        <DotMatrixRow label="HRV" valueLabel={NO_DATA} filled={0} color={tokens.health.hrv} />
      </Stack>
    );
  },
};
