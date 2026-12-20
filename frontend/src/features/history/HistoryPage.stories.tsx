import {emptyHistoryPage, historyFilters, historyPage} from '@/storybook/fixtures/history';

import HistoryPage from './HistoryPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * History `/activities` — filterable ride list (sport, search, date range) with pagination, plus a
 * calendar view (`?view=calendar`) and a route heatmap (`?view=map`, Leaflet; not shown here).
 *
 * Data: `useHistoryActivities(filters)` → `GET /v2/activities` (key `['v2','activities',filters]`,
 * size 20 for the list, 100 for the calendar); map view → `useRouteHeatmap` → `/activities/heatmap`.
 * Built from `@/ui` `Page`, `PageHeader` (display title), `SegmentedTabs` (view), `StatusList` (ride rows and calendar days), `LoadingState`, `ErrorState`, `EmptyState`;
 * `HistoryView` (rides `DataTable`, `RouteTrace`, `ToggleGroup`, `FilterSelect`), `historyModel.toHistoryRows`, `components/common/PolishDateField`, lazy `features/history/map/RouteHeatmap`.
 *
 * Do: keep filters in the URL (shareable, back button works). Don't: load the heatmap unless the map view is open.
 */
const meta = {
  title: 'Screens/HistoryPage',
  component: HistoryPage,
  // Unseeded requests stay pending (loading) instead of resolving with the dev server's index.html.
  parameters: {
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

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };

export const PhoneCalendar: Story = { ...Calendar, globals: { viewport: { value: 'mobile1' } } };

export const Light: Story = { globals: { theme: 'light' } };
