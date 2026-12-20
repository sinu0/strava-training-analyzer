import { fn } from 'storybook/test';

import { weatherLocations } from '@/storybook/fixtures/weather';

import WeatherStudioMap from './WeatherStudioMap';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * 420 px Leaflet map of the weather studio: saved locations as circles (active one larger), the
 * selected point highlighted; clicking the map or a location selects a point to forecast.
 * Used in `features/weather/WeatherPage.tsx`. Tiles load from the network — offline the map stays grey.
 *
 * Props: `selectedPoint` ({lat, lon, label}), `locations`, `onSelectPoint`.
 *
 * Do: take marker colours from `tokens.map.location`. Don't: fetch forecasts here — the page reacts
 * to `onSelectPoint`.
 */
const meta = {
  title: 'Components/weather/WeatherStudioMap',
  component: WeatherStudioMap,
  args: {
    selectedPoint: { lat: 50.0614, lon: 19.9366, label: 'Kraków' },
    locations: weatherLocations,
    onSelectPoint: fn(),
  },
} satisfies Meta<typeof WeatherStudioMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** No saved locations yet: only the selected point. */
export const NoLocations: Story = { args: { locations: [] } };
