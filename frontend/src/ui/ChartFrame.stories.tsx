import ShowChartIcon from '@mui/icons-material/ShowChart';
import { Box } from '@mui/material';

import { CHART, CTL_TREND, LOAD, noop } from '@/storybook/fixtures/ui';

import ChartFrame from './ChartFrame';
import LegendStat from './LegendStat';
import Sparkline from './Sparkline';
import StatusPill from './StatusPill';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * A `Widget` that owns the shared loading, error and empty states of a chart, so every chart in the
 * app fails and waits the same way (e.g. `features/sensors/CalibrationChart`, `components/weight/WeightChart`).
 * Pair it with `useChartVisuals()` to style Recharts grids, axes and tooltips from the theme.
 *
 * - Do: pass the query state straight in (`loading`, `error`, `empty`, `onRetry`) instead of branching around it.
 * - Do: use `empty` when the data loaded but has nothing to plot — never draw a flat line of zeros.
 * - Don't: nest it in another `Widget`/`Surface`; it already is one.
 * - Don't: hard-code chart colours — take them from `tokens.chart.*`.
 */
const meta = {
  title: 'UI/ChartFrame',
  component: ChartFrame,
  args: {
    title: 'Fitness (CTL)',
    subtitle: 'Last 6 weeks',
    icon: <ShowChartIcon />,
    loading: false,
    error: null,
    empty: false,
    children: <Sparkline values={CTL_TREND} ariaLabel="CTL rising from 24.1 to 31.6 over 6 weeks" />,
  },
  argTypes: {
    icon: { control: false },
    action: { control: false },
    legend: { control: false },
    children: { control: false },
    error: { control: 'text' },
    onRetry: { action: 'retry' },
  },
} satisfies Meta<typeof ChartFrame>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithLegend: Story = {
  args: {
    legend: <StatusPill label={`CTL ${LOAD.ctl}`} tone="info" size="sm" />,
    children: (
      <>
        <Sparkline values={CTL_TREND} color={CHART.pmc.CTL} ariaLabel="CTL trend" />
        <Box sx={{ display: 'flex', gap: 3, mt: 2 }}>
          <LegendStat label="CTL" value={LOAD.ctl} color={CHART.pmc.CTL} />
          <LegendStat label="ATL" value={LOAD.atl} color={CHART.pmc.ATL} />
          <LegendStat label="TSB" value={LOAD.tsb} color={CHART.pmc.TSB} />
        </Box>
      </>
    ),
  },
};

export const Loading: Story = { args: { loading: true } };

export const LoadingCustomMessage: Story = { args: { loading: true, loadingMessage: 'Computing power curve…' } };

// a11y todo (component defect): ErrorState/EmptyState titles render as MUI's default <h6> for
// subtitle1/subtitle2, which skips levels under the widget's <h2> title → axe `heading-order`.
const headingOrderTodo = { a11y: { test: 'todo' } } as const;

export const ErrorWithRetry: Story = { parameters: headingOrderTodo, args: { error: 'Could not load the fitness history (HTTP 503).', onRetry: noop } };

export const ErrorWithoutRetry: Story = { parameters: headingOrderTodo, args: { error: 'This activity has no power stream.' } };

export const Empty: Story = { parameters: headingOrderTodo, args: { empty: true } };

export const EmptyWithDescription: Story = {
  parameters: headingOrderTodo,
  args: {
    empty: true,
    emptyTitle: 'No rides with power yet',
    emptyDescription: 'Sync a ride recorded with a power meter to see your fitness trend.',
    emptyIllustration: '/illustrations/empty-analytics.png',
  },
};
