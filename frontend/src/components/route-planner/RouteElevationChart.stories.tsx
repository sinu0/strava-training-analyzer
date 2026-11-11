import { fn } from 'storybook/test';

import { elevationPoints } from '@/storybook/fixtures/route';

import RouteElevationChart from './RouteElevationChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Titled panel around `ElevationProfile` shown under the planner map (`pages/RoutePlannerPage.tsx`)
 * once a route has elevation data.
 *
 * Props: `elevationPoints`, `onHover(index | null)` — syncs the highlighted point on the map.
 *
 * Do: change the chart itself in `route/ElevationProfile`. Don't: render it without points — the
 * page hides it then; the empty hint comes from `ElevationProfile`.
 */
const meta = {
  title: 'Components/route-planner/RouteElevationChart',
  component: RouteElevationChart,
  args: { elevationPoints, onHover: fn() },
} satisfies Meta<typeof RouteElevationChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { elevationPoints: [] } };
