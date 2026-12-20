import { Box } from '@mui/material';

import TrendChart from './TrendChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

const DAYS = Array.from({ length: 30 }, (_, i) => {
  const date = new Date(Date.UTC(2026, 10, 12 + i)).toISOString().slice(0, 10);
  return {
    date,
    hrv: Math.round(52 + Math.sin(i / 3) * 6 + (i % 5) - 2),
    deep: +(1.4 + Math.sin(i / 4) * 0.3).toFixed(1),
    light: +(3.6 + Math.cos(i / 5) * 0.4).toFixed(1),
    rem: +(1.5 + Math.sin(i / 2) * 0.2).toFixed(1),
    awake: +(0.4 + (i % 3) * 0.1).toFixed(1),
  };
});
const dayMonth = (value: string) => `${value.slice(8, 10)}.${value.slice(5, 7)}`;

/**
 * One trend over days in the accent colour, with a dashed neutral reference (period average, goal, healthy threshold),
 * or stacked parts per day (`kind="bars"`, accent steps + legend). Put it in a `Panel`; the panel title names the series.
 *
 * - Do: one series per area chart; pass `unit` so the axis and the tooltip read "54 ms".
 * - Do: mark a neutral part of a stack with `muted` (sleep: awake).
 * - Don't: colour series per meaning — the accent is the only data colour here; use `CompareChart` for two periods.
 */
const meta = {
  title: 'UI/TrendChart',
  component: TrendChart,
  args: {
    data: DAYS, xKey: 'date', formatX: dayMonth, series: [{ key: 'hrv', label: 'HRV' }], unit: 'ms',
    reference: { value: 52 }, ariaLabel: 'HRV z 30 dni, średnia 52 ms',
  },
  decorators: [(Story) => <Box sx={{ maxWidth: 720 }}><Story /></Box>],
} satisfies Meta<typeof TrendChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const GoalLine: Story = {
  args: {
    data: DAYS.map((d, i) => ({ date: d.date, weight: +(76.2 - i * 0.06 + Math.sin(i) * 0.25).toFixed(1) })),
    series: [{ key: 'weight', label: 'Waga' }], unit: 'kg', yDomain: ['dataMin - 1', 'dataMax + 1'],
    reference: { value: 74, label: 'Cel 74 kg' }, ariaLabel: 'Waga z 30 dni, cel 74 kg', height: 280,
  },
};

export const StackedBars: Story = {
  args: {
    kind: 'bars', unit: 'h', reference: null, height: 220, ariaLabel: 'Fazy snu z 30 dni',
    series: [{ key: 'deep', label: 'Głęboki' }, { key: 'light', label: 'Płytki' }, { key: 'rem', label: 'REM' }, { key: 'awake', label: 'Wybudzenia', muted: true }],
  },
};

export const NoData: Story = { args: { data: [], ariaLabel: 'Brak pomiarów HRV' } };
