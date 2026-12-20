import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import { Box } from '@mui/material';

import type { MockupCrop } from '@/storybook/reference/crops';

import CompareChart from './CompareChart';
import EmptyState from './feedback/EmptyState';
import LoadingState from './feedback/LoadingState';

import type { Meta, StoryObj } from '@storybook/react-vite';

const MOCKUP = 'redesign/analysis-compare.webp';
const loadCrop: MockupCrop = { src: MOCKUP, rect: [110, 203, 934, 280] };
const powerCrop: MockupCrop = { src: MOCKUP, rect: [110, 500, 934, 331] };

const LOAD = Array.from({ length: 84 }, (_, day) => {
  const ctlA = 45 + 29 * Math.sqrt(day / 83) + Math.sin(day / 5) * 1.5;
  const ctlB = 46 + 44 * Math.sqrt(day / 83) + Math.sin(day / 5) * 1.5;
  const swing = Math.sin(day * 2.4) * 5 + Math.sin(day * 0.9) * 3;
  return { day, ctlA, atlA: ctlA + 3 + swing, ctlB, atlB: ctlB + 3 + swing };
});
const WEEKS = Array.from({ length: 12 }, (_, k) => ({ value: k * 7 + 3, label: `Tydz. ${k + 1}` }));
const EFFORTS_A: Record<number, number> = { 3: 1210, 5: 1176, 10: 900, 15: 760, 30: 699, 60: 543, 120: 452, 300: 388, 600: 320, 1200: 258, 1800: 240, 3600: 218 };
const EFFORTS_B: Record<number, number> = { 3: 1300, 5: 1270, 10: 980, 15: 815, 30: 748, 60: 582, 120: 480, 300: 408, 600: 336, 1200: 273, 1800: 252, 3600: 229 };
const POWER = Object.keys(EFFORTS_A).map(Number).map((seconds) => ({ seconds, a: EFFORTS_A[seconds]!, b: EFFORTS_B[seconds]! }));
const DURATIONS = [5, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600].map((value) => ({
  value, label: value < 60 ? `${value} s` : value < 3600 ? `${value / 60} min` : `${value / 3600} h`,
}));

/**
 * Two periods on one chart — Analysis compare (mockup `analysis-compare.webp`): period A in blue, period B in the
 * accent. `main` series are bold lines over a gradient, `thin` ones quiet lines (ATL next to CTL). The legend sits in
 * the panel header (`header`, line keys) or under the chart (`footer`, dots); `callout` boxes one A | B figure over the
 * top right (the 20 min power). `status` replaces the chart while loading or when there is nothing to draw.
 *
 * - Do: align both periods on the same x (day of the period, duration) so they read against each other.
 * - Don't: use it for one series (`Sparkline`, `StreamChart`) or for more than two periods.
 */
const meta = {
  title: 'UI/CompareChart',
  component: CompareChart,
  parameters: { layout: 'fullscreen', mockup: loadCrop },
  decorators: [(Story) => <Box sx={{ width: 934 }}><Story /></Box>],
  args: {
    title: 'Obciążenie treningowe (CTL / ATL)',
    icon: <LayersOutlinedIcon />,
    ariaLabel: 'CTL i ATL okresów A i B',
    data: LOAD,
    xKey: 'day',
    xTicks: WEEKS,
    height: 222,
    series: [
      { key: 'ctlA', label: 'CTL – okres A', period: 'a' }, { key: 'atlA', label: 'ATL – okres A', period: 'a', weight: 'thin' },
      { key: 'ctlB', label: 'CTL – okres B', period: 'b' }, { key: 'atlB', label: 'ATL – okres B', period: 'b', weight: 'thin' },
    ],
  },
} satisfies Meta<typeof CompareChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Load: Story = {};

export const PowerCurve: Story = {
  parameters: { mockup: powerCrop },
  args: {
    title: 'Krzywa mocy',
    description: 'Tylko potwierdzony pomiar mocy',
    icon: <BoltRoundedIcon />,
    ariaLabel: 'Krzywa mocy okresów A i B',
    data: POWER,
    xKey: 'seconds',
    xScale: 'log',
    xTicks: DURATIONS,
    yUnit: 'W',
    yFromZero: true,
    height: 212,
    legend: 'footer',
    series: [{ key: 'a', label: 'Okres A (maj – sie)', period: 'a' }, { key: 'b', label: 'Okres B (sie – lis)', period: 'b' }],
    callout: { label: 'Moc 20 min', a: '258', b: '273', unit: 'W', change: '+15 W (+6%)', tone: 'success' },
  },
};

export const Loading: Story = { args: { status: <LoadingState message="Ładowanie…" /> } };

export const Empty: Story = {
  args: { status: <EmptyState title="Brak obciążenia" description="Brak danych nie jest prezentowany jako zerowa forma." /> },
};
