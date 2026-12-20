import { settingsQueries } from '@/storybook/fixtures/settingsScreens';

import WeatherTab from './WeatherTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → Weather: weather cache job status and per-location / all-location refresh.
 *
 * Data: `useWeatherJobStatus` → `GET /admin/weather-job-status` (key `['weatherJobStatus']`), `useWeatherLocations` → `GET /weather/locations` (key `['weatherLocations']`); refresh mutations.
 * Built from `features/settings/admin/WeatherJobSection`.
 *
 * Do: show failed locations. Don't: refresh inactive locations.
 */
const meta = {
  title: 'Features/settings/WeatherTab',
  component: WeatherTab,
  parameters: { queryData: settingsQueries() },
} satisfies Meta<typeof WeatherTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
