import { formDays } from '@/storybook/fixtures/form';
import { ChartFrame } from '@/ui';

import FormHistoryChart from './FormHistoryChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Daily form chart: bars = deviation from the norm coloured by class (good / normal / bad), line =
 * smoothed trend. Pure presentational — the days come from `useFormHistory` in `FormAnalysisPanel`.
 *
 * Built from Recharts + `useChartVisuals()` (grid, axis, tooltip, bar radius); class colours from `tokens.chart` (good = accent, off = ATL, normal = quiet tick).
 *
 * Do: render inside `ChartFrame`. Don't: pass days without `formIndexPct` (they are skipped).
 */
const meta = {
  title: 'Features/form/FormHistoryChart',
  component: FormHistoryChart,
  args: { days: formDays },
  render: args => <ChartFrame title="Form"><FormHistoryChart {...args} /></ChartFrame>,
} satisfies Meta<typeof FormHistoryChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const FewDays: Story = { args: { days: formDays.slice(0, 6) } };
