import { routeQueries } from '@/storybook/fixtures/routes';

import RoutePlannerPage from './RoutePlannerPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Route planner (`/routes`, entered from Weather): display-italic header with the mobile-shortcut pin, Leaflet map for
 * waypoints and generated alternatives (with weather stops), sidebar with routing preferences, route
 * generator, stats and saved routes, and the elevation chart linked to the map by hover.
 *
 * Data: `useRoutePlannerState` (`features/routes/`, reducer = UI state only) → `useRoutes` → `GET /routes` (`['routes']`),
 * `useRoutePreview` → `POST /routes/preview` (`['routePreview', waypoints, preferences]`), `useRouteElevation` →
 * `POST /v2/elevation` (`['routeElevation', points]`), `useGenerateRouteAlternatives` mutation, create/delete/GPX
 * export mutations, `useRouteWeather` → `/weather/current` per stop (only when weather is shown);
 * `useUiPreferences` → `GET /v2/ui-preferences` (`['v2','ui-preferences']`).
 * Adapter over `RoutePlannerView` (`routePlannerModel`): `PageHeader`, `KeyNumbersBand`, `Panel`s (generator, new route,
 * preferences, saved routes as a `DataTable`); slots `features/routes/map/RouteMap`, `ui/ElevationProfile`,
 * `features/routes/MobileShortcutPinButton`.
 *
 * Do: keep UI state in the reducer and server data in query hooks keyed by their inputs. Don't: fetch inside map children or reducer actions. Map tiles need network and
 * may stay blank in Storybook.
 */
const meta = {
  title: 'Screens/RoutePlannerPage',
  component: RoutePlannerPage,
  parameters: { layout: 'fullscreen', route: '/routes', queryData: routeQueries() },
} satisfies Meta<typeof RoutePlannerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** New user: no saved routes. */
export const Empty: Story = { parameters: { queryData: routeQueries([]) } };

/** Unseeded queries: saved routes loading, no shortcut button. */
export const Loading: Story = { parameters: { queryData: [] } };

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };

export const PhoneEmpty: Story = { ...Empty, globals: { viewport: { value: 'mobile1' } } };

export const Light: Story = { globals: { theme: 'light' } };
