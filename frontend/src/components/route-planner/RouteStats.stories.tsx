import { Box } from '@mui/material';

import { routePreview } from '@/storybook/fixtures/route';

import RouteStats from './RouteStats';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Summary of the planned route: distance, elevation gain, estimated time and TSS, plus chips for
 * the routing provider/profile and surface coverage (paved, cycleways, quiet roads).
 * Used in `pages/route-planner/RoutePlannerSidebar.tsx` once there are ≥ 2 waypoints.
 *
 * Key props: totals (`totalDistance` m, `totalGain` m, `estimatedTimeSec`, `estimatedTss` — 0 shows
 * "—"), `routePreview` (null hides the routing chips), `isRouting`, `showWeather` + `weatherStopCount`.
 *
 * Do: keep "no value" as "—", never 0. Don't: compute totals here; they come from the planner.
 */
const meta = {
  title: 'Components/route-planner/RouteStats',
  component: RouteStats,
  args: {
    totalDistance: 12_400,
    totalGain: 118,
    estimatedTimeSec: 1_740,
    estimatedTss: 24,
    routePreview,
    routeProviderLabel: 'BRouter',
    generationInfo: null,
    showWeather: false,
    weatherStopCount: 0,
    isRouting: false,
  },
  decorators: [(Story) => <Box sx={{ maxWidth: 380 }}><Story /></Box>],
} satisfies Meta<typeof RouteStats>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Routing: Story = { args: { isRouting: true } };

export const WithWeatherAndGenerator: Story = {
  args: { showWeather: true, weatherStopCount: 4, generationInfo: { sourceName: 'Tyniec loop' } },
};

/** Straight-line route without a routing preview: no chips, TSS unknown. */
export const MissingData: Story = { args: { routePreview: null, routeProviderLabel: null, estimatedTss: 0 } };
