import { demoPowerCurve, demoPowerCurvePrevious } from '@/storybook/fixtures/charts';
import { useTokens } from '@/ui';

import PowerCurveChart from './PowerCurveChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Mean-maximal power curve (best average power for 1 s … 60 min) on a log time axis, optionally
 * with comparison series (previous season, another range). Used by `features/analysis/AnalysisPage.tsx`.
 *
 * Props: `data` (`PowerCurve | undefined`), `comparisonSeries` (`{ key, label, data, color, dashed }[]`,
 * empty series are dropped).
 *
 * Do: pass comparison colours from chart tokens. Don't: fill missing durations with 0.
 */
const meta = {
  title: 'Components/PowerCurveChart',
  component: PowerCurveChart,
  args: { data: demoPowerCurve },
  decorators: [(Story) => <div style={{ width: 720 }}><Story /></div>],
} satisfies Meta<typeof PowerCurveChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

function WithComparison() {
  const tokens = useTokens();
  return (
    <PowerCurveChart
      data={demoPowerCurve}
      comparisonSeries={[
        { key: 'previous', label: '2025', data: demoPowerCurvePrevious, color: tokens.chart.secondary, dashed: true },
      ]}
    />
  );
}

export const Comparison: Story = { render: () => <WithComparison /> };

/** No rides with power in the range. */
export const Empty: Story = { args: { data: undefined } };
