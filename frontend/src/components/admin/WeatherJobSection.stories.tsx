import { fn } from 'storybook/test';

import { weatherJobStatus, weatherLocations } from '@/storybook/fixtures/admin';

import WeatherJobSection from './WeatherJobSection';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Weather refresh job: schedule, last run status and counts, failures, and buttons to refresh all
 * locations or a single active one.
 *
 * Used in Settings → Weather (`features/settings/tabs/WeatherTab.tsx`).
 *
 * Key props: `weatherJobStatus`, `weatherLocations`, `refreshWeatherPending`,
 * `refreshAllWeatherPending`, `onRefreshWeather(name)`, `onRefreshAllWeather`.
 *
 * Do: pass `undefined` while loading (status reads "idle", time "never"). Don't: refresh inactive locations.
 */
const meta = {
  title: 'Components/admin/WeatherJobSection',
  component: WeatherJobSection,
  args: {
    weatherJobStatus,
    weatherLocations,
    refreshWeatherPending: false,
    refreshAllWeatherPending: false,
    onRefreshWeather: fn(),
    onRefreshAllWeather: fn(),
  },
} satisfies Meta<typeof WeatherJobSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Refreshing: Story = { args: { refreshAllWeatherPending: true } };

export const WithFailures: Story = {
  args: {
    weatherJobStatus: {
      ...weatherJobStatus,
      status: 'partial_failure',
      locationsProcessed: 2,
      locationsFailed: 1,
      errorMessage: 'Open-Meteo: timeout for Zakopane',
    },
  },
};

/** Job never ran, no locations configured. */
export const MissingData: Story = { args: { weatherJobStatus: undefined, weatherLocations: [] } };
