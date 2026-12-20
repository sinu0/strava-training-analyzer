import { Stack } from '@mui/material';

import { CHART } from '@/storybook/fixtures/ui';

import LegendDot from './LegendDot';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Series key of a chart: a coloured dot and a label (Analysis → Fitness, the power curve, the PMC tooltip).
 *
 * - Do: pass the series colour from `tokens.chart.*`, the same one the chart line uses.
 * - Do: use `size="body"` for rows inside a `ChartTooltipCard`.
 * - Don't: use it when the entry also shows a figure — that is `LegendStat`.
 */
const meta = {
  title: 'UI/LegendDot',
  component: LegendDot,
  args: { color: CHART.primary, label: 'Trusted days' },
  argTypes: { color: { control: 'color' } },
} satisfies Meta<typeof LegendDot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ChartLegend: Story = {
  render: (args) => (
    <Stack direction="row" spacing={2}>
      <LegendDot {...args} />
      <LegendDot color={CHART.tick} label="Suspect" />
    </Stack>
  ),
};

export const Body: Story = { args: { size: 'body', label: 'Fitness (CTL)', color: CHART.pmc.CTL } };
