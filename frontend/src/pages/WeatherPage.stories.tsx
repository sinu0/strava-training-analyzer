import { weatherQueries } from '@/storybook/fixtures/weatherScreens';

import WeatherPage from './WeatherPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Weather studio (`/weather`, from More): display-italic header (no illustration), a ride decision for the selected point, location
 * menu, Leaflet map to pick a point, today/week forecast views with best ride windows, comparison with
 * the saved location and the scoring-profile panel (temperature, wind, rain weights); links to `/routes`.
 *
 * Data (`hooks/useAnalytics`): `useWeatherLocations` → `GET /weather/locations` (`['weatherLocations']`),
 * `useWeatherGradient(name)` → `/weather/gradient` (`['weatherGradient',name]`), `useWeatherPointGradient`
 * → `/weather/gradient/point` (`['weatherPointGradient',lat,lon,label]`); mutations add/activate/delete
 * location and refresh cache. Scoring profile, point and view live in localStorage.
 * Built from `@/ui` `Page`, `PageHeader`, `Widget` and `components/weather/*` (`WeatherWidgetHeader`, `WeatherStudioMap`,
 * `WeatherForecastViews`, `WeatherAlgorithmPanel`, `WeatherLocationMenu`), scoring in `utils/weatherScoring`.
 *
 * Do: rescore on the client with the profile. Don't: add colours outside tokens (the page still uses
 * legacy `utils/colors`). Map tiles need network and may stay blank in Storybook.
 */
const meta = {
  title: 'Screens/WeatherPage',
  component: WeatherPage,
  parameters: { layout: 'fullscreen', route: '/weather', queryData: weatherQueries() },
} satisfies Meta<typeof WeatherPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Unseeded queries: no locations and the forecast still loading. */
export const Loading: Story = { parameters: { queryData: [] } };

/** No saved locations yet. */
export const Empty: Story = { parameters: { queryData: weatherQueries(true) } };

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };

export const Light: Story = { globals: { theme: 'light' } };
