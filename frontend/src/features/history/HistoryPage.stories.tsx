import {emptyHistoryPage, historyFilters, historyPage} from '@/storybook/fixtures/history';
import { pendingApi } from '@/storybook/fixtures/pendingApi';

import HistoryPage from './HistoryPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * History `/activities` — filterable ride list (sport, search, date range) with pagination, plus a
 * calendar view (`?view=calendar`) and a route heatmap (`?view=map`, Leaflet; not shown here).
 *
 * Data: `useHistoryActivities(filters)` → `GET /v2/activities` (key `['v2','activities',filters]`,
 * size 20 for the list, 100 for the calendar); map view → `useRouteHeatmap` → `/activities/heatmap`.
 * Built from `@/ui` `Page`, `Surface`, `LoadingState`, `ErrorState`, `EmptyState`;
 * `components/activity/ActivityListCardV2`, `components/common/PolishDateField`, lazy `components/RouteHeatmap`.
 *
 * Do: keep filters in the URL (shareable, back button works). Don't: load the heatmap unless the map view is open.
 */
const meta = {
  title: 'Screens/HistoryPage',
  component: HistoryPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  beforeEach: pendingApi,
  // a11y todo (component defect): heading-order — a `subtitle2` filter label renders as <h6> under the page h1.
  parameters: {
    a11y: { test: 'todo' },
    layout: 'fullscreen',
    route: '/activities',
    queryData: [[['v2', 'activities', historyFilters()], historyPage]],
  },
} satisfies Meta<typeof HistoryPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Calendar: Story = {
  parameters: { route: '/activities?view=calendar', queryData: [[['v2', 'activities', historyFilters('calendar')], historyPage]] },
};

/** New user: nothing imported yet. */
export const Empty: Story = {
  parameters: { queryData: [[['v2', 'activities', historyFilters()], emptyHistoryPage]] },
};

export const Loading: Story = { parameters: { queryData: [] } };
