import { weatherQueries } from '@/storybook/fixtures/weatherScreens';

import WeatherPage from './WeatherPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Weather studio (`/weather`, from More), one axis: display-italic title with the ride decision as the verdict line,
 * hero (condition, temperature in display italic, wind / rain / score stats | "Najlepsze okno 10:00–12:00" and tomorrow's
 * window, the one contained action "Otwórz planer z pogodą"), today hour by hour (`HourlyForecast`), a calm map panel
 * (Leaflet, click to pick a point; save it as a location) next to the week as a `StatusList` (`WeekForecast`), and the
 * scoring profile (`WeatherAlgorithmPanel`) collapsed at the end. Location management and refresh are outline `RoundAction`s.
 *
 * Data (`features/weather/useWeather`): `useWeatherLocations` → `GET /weather/locations` (`['weatherLocations']`),
 * `useWeatherGradient(name)` → `/weather/gradient` (`['weatherGradient',name]`), `useWeatherPointGradient`
 * → `/weather/gradient/point` (`['weatherPointGradient',lat,lon,label]`); mutations add/activate/delete
 * location and refresh cache. Scoring profile and point live in localStorage.
 *
 * Adapter `WeatherPage` → `buildWeatherModel` → `WeatherView` (scenic header, outdoor-score gauge, `HeroCallout`, `HourTile` strip).
 *
 * Do: rescore on the client with the profile; orange is the only accent (score bars, best window). Don't: bring back
 * score-band gradients or coloured cards. Map tiles need network and may stay blank in Storybook.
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
