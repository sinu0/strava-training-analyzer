import { Stack } from '@mui/material';

import { CHART, LOAD, NO_DATA } from '@/storybook/fixtures/ui';

import LegendStat from './LegendStat';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * A chart legend entry that doubles as a figure ("● CTL / 31.6"). Put a row of them under a chart so the
 * reader gets the series colour and the current value at once (see the Activity card of the `/design-system`
 * catalogue and *UI/ChartFrame → With legend*).
 *
 * - Do: use the same `color` as the series it describes, from `tokens.chart.*`.
 * - Do: keep labels short (one word); they truncate.
 * - Don't: use it without a chart — a plain figure is `Metric`.
 * - Don't: render a missing value as 0 — use "—" and drop the unit.
 */
const meta = {
  title: 'UI/LegendStat',
  component: LegendStat,
  args: { label: 'CTL', value: LOAD.ctl, unit: undefined, color: CHART.pmc.CTL },
  argTypes: { color: { control: 'color' } },
} satisfies Meta<typeof LegendStat>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithUnit: Story = { args: { label: 'Trainer', value: '386', unit: 'kcal', color: CHART.secondary } };

export const PmcRow: Story = {
  render: () => (
    <Stack direction="row" spacing={4}>
      <LegendStat label="CTL" value={LOAD.ctl} color={CHART.pmc.CTL} />
      <LegendStat label="ATL" value={LOAD.atl} color={CHART.pmc.ATL} />
      <LegendStat label="TSB" value={LOAD.tsb} color={CHART.pmc.TSB} />
    </Stack>
  ),
};

export const MissingData: Story = { args: { label: 'HRV', value: NO_DATA, color: CHART.secondary } };
