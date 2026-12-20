import { Box } from '@mui/material';

import { CHART, CTL_TREND } from '@/storybook/fixtures/ui';
import type { MockupCrop } from '@/storybook/reference/crops';

import Sparkline from './Sparkline';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Lightweight smooth line with a highlighted point, drawn as SVG without a chart library — safe in dense
 * layouts and widget headers (see the Activity card of the `/design-system` catalogue).
 *
 * - Do: use it for a trend shape (CTL over weeks, weight); put the current number next to it as a `Metric`.
 * - Do: write the trend into `ariaLabel` ("CTL rising from 24 to 32").
 * - Don't: use it when the reader needs axes or exact values — use Recharts in a `ChartFrame`.
 * - Don't: feed it fewer than 2 points expecting a line; it renders an empty box of the same height.
 */
const meta = {
  title: 'UI/Sparkline',
  component: Sparkline,
  args: { values: CTL_TREND, height: 96, grid: true, ariaLabel: 'CTL rising from 24.1 to 31.6 over 6 weeks' },
  argTypes: {
    color: { control: 'color' },
    height: { control: { type: 'range', min: 32, max: 200, step: 8 } },
    markerIndex: { control: { type: 'number', min: 0, max: CTL_TREND.length - 1 } },
  },
  decorators: [(Story) => <Box sx={{ maxWidth: 420 }}><Story /></Box>],
} satisfies Meta<typeof Sparkline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const MarkerInTheMiddle: Story = { args: { markerIndex: 6 } };

export const WithoutMarker: Story = { args: { markerIndex: null } };

export const WithoutGridCustomColour: Story = { args: { grid: false, color: CHART.pmc.TSB, height: 48 } };

export const Flat: Story = { args: { values: [31.6, 31.6, 31.6, 31.6], ariaLabel: 'CTL unchanged at 31.6' } };

/** Fewer than two points: an empty box keeps the layout. */
export const NotEnoughData: Story = { args: { values: [31.6], ariaLabel: 'Not enough data for a trend' } };

/** Ride detail stat panel ("Puls"): a thin `tone="error"` trace without grid or marker; crop of `activity-detail.webp`. */
export const ToneThinTrace: Story = {
  args: { values: [128, 131, 127, 134, 129, 133, 130, 136, 131, 134, 129, 132], tone: 'error', strokeWidth: 1.5, grid: false, markerIndex: null, height: 36, ariaLabel: 'Przebieg tętna' },
  decorators: [(Story) => <Box sx={{ width: 82 }}><Story /></Box>],
  parameters: { mockup: { src: 'redesign/activity-detail.webp', rect: [604, 655, 82, 36] } satisfies MockupCrop },
};
