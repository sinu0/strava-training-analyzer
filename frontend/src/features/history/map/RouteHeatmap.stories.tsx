import { apiResponds } from '@/storybook/api';
import { demoHeatmap } from '@/storybook/fixtures/charts';

import RouteHeatmap from './RouteHeatmap';

import type { Meta, StoryObj } from '@storybook/react-vite';

const KEY = ['activityRouteHeatmap'];

/**
 * Personal heatmap of all ridden routes: base map plus server-rendered heat tiles
 * (`/api/activities/heatmap/tile/…`), fitted to the ridden area, with stats and legend overlays.
 * Shows loading, "rebuilding" (first run / after import) and empty states. Data comes from
 * `useRouteHeatmap()`. Used by `features/history/HistoryPage.tsx` (map view).
 *
 * No props. Do: keep heat colours in `tokens.map`. Don't: draw segments client-side — tiles are
 * rendered by the backend for performance. In Storybook the heat tiles and base tiles do not load.
 */
const meta = {
  title: 'Components/RouteHeatmap',
  component: RouteHeatmap,
  parameters: { queryData: [[KEY, demoHeatmap]] },
} satisfies Meta<typeof RouteHeatmap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = {
  parameters: { queryData: [] },
};

/** First import: the backend is still building the heatmap. */
export const Rebuilding: Story = {
  parameters: { queryData: [[KEY, { ...demoHeatmap, status: 'rebuilding' }]] },
};

/** No GPS rides yet. */
export const Empty: Story = {
  parameters: { queryData: [[KEY, { ...demoHeatmap, segmentCount: 0, routeCount: 0, bounds: null, totalDistanceKm: 0, maxCount: 0 }]] },
};

/** Request failed: falls back to the empty state. */
export const LoadError: Story = { parameters: { queryData: [] }, beforeEach: apiResponds('error') };
