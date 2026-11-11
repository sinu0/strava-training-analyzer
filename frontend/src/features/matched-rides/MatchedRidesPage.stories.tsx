import { Route, Routes } from 'react-router-dom';

import { DEMO_ROUTE_GROUP_ID, routeGroupDetail } from '@/storybook/fixtures/matchedRides';
import { pendingApi } from '@/storybook/fixtures/pendingApi';

import MatchedRidesPage from './MatchedRidesPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Matched rides `/matched-rides/:routeGroupId` — every ride of the same route: best / average /
 * slowest speed, change of the latest ride vs previous, average and record, a speed trend chart and
 * the ride table.
 *
 * Data: `useMatchedRideGroup` → `GET /v2/matched-rides/{id}` (`['v2','matched-ride','group',id]`).
 * Built from `@/ui` `Page`, `Surface`, `Metric`, `LoadingState`, `ErrorState`; Recharts with
 * `speedChartDomain` (`chartScale.ts`) and theme tokens; MUI `Table`.
 *
 * Do: compare like with like (same direction variant). Don't: start the speed axis at zero (`speedChartDomain`).
 */
const meta = {
  title: 'Screens/MatchedRidesPage',
  component: MatchedRidesPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  beforeEach: pendingApi,
  render: () => <Routes><Route path="/matched-rides/:routeGroupId" element={<MatchedRidesPage />} /></Routes>,
  // a11y todo (component defects): aria-prohibited-attr — the chart Box has aria-label without a role; heading-order — h6
  // section titles after the page h1; Loading: aria-progressbar-name — @/ui LoadingState has no accessible name.
  parameters: {
    a11y: { test: 'todo' },
    layout: 'fullscreen',
    route: `/matched-rides/${DEMO_ROUTE_GROUP_ID}`,
    queryData: [[['v2', 'matched-ride', 'group', DEMO_ROUTE_GROUP_ID], routeGroupDetail]],
  },
} satisfies Meta<typeof MatchedRidesPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Only two rides of the route so far. */
export const TwoRides: Story = {
  parameters: {
    queryData: [[['v2', 'matched-ride', 'group', DEMO_ROUTE_GROUP_ID], { ...routeGroupDetail, rideCount: 2, rides: routeGroupDetail.rides.slice(-2) }]],
  },
};

export const Loading: Story = { parameters: { queryData: [] } };
