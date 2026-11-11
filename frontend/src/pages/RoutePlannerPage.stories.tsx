import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { routeQueries } from '@/storybook/fixtures/routes';

import RoutePlannerPage from './RoutePlannerPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Route planner (`/routes`, entered from Weather): hero with the mobile-shortcut pin, Leaflet map for
 * waypoints and generated alternatives (with weather stops), sidebar with routing preferences, route
 * generator, stats and saved routes, and the elevation chart linked to the map by hover.
 *
 * Data: `useRoutePlannerState` (`pages/route-planner/`) → `useRoutes` → `GET /routes` (`['routes']`),
 * create/delete/GPX export mutations, `useRouteWeather` → `/weather/current` per stop (only when weather is
 * shown); `useUiPreferences` → `GET /v2/ui-preferences` (`['v2','ui-preferences']`).
 * Built from `@/ui` `Page`, `HeroCard` and `components/route-planner/*` (`RouteMap`, `RouteElevationChart`),
 * `pages/route-planner/RoutePlannerSidebar`, `components/settings/MobileShortcutPinButton`.
 *
 * Do: keep planner state in the reducer hook. Don't: fetch inside map children. Map tiles need network and
 * may stay blank in Storybook.
 */
const meta = {
  title: 'Screens/RoutePlannerPage',
  component: RoutePlannerPage,
  // a11y todo (component defect): heading-order — sidebar `gutterBottom` Typography skips a level; SavedRoutesList:
  // nested-interactive + list — ListItemButton holds action buttons and the List has non-<li> children.
  parameters: { a11y: { test: 'todo' }, layout: 'fullscreen', route: '/routes', queryData: routeQueries() },
} satisfies Meta<typeof RoutePlannerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** New user: no saved routes. */
export const Empty: Story = { parameters: { queryData: routeQueries([]) } };

/** Unseeded queries: saved routes loading, no shortcut button. */
export const Loading: Story = { parameters: { queryData: [] }, beforeEach: pendingApi };
