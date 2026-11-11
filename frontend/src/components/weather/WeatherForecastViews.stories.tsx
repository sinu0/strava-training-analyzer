import { Box } from '@mui/material';

import { weatherGradient } from '@/storybook/fixtures/weather';

import { HourlyForecast, WeekForecast } from './WeatherForecastViews';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Forecast parts of `pages/WeatherPage.tsx`: `HourlyForecast` (today 05–22 as a scrollable row — hour, condition,
 * temperature, an orange score bar, wind; the best window is highlighted, each hour has a tooltip with details) and
 * `WeekForecast` (a divided `StatusList`, one row per day with temperatures, wind, rain, best window and a score track).
 *
 * Do: keep the day matching on `localDate()` — fixtures generate dates relative to today. Don't:
 * compute scores here or colour hours by score bands; they come from the backend (or the studio profile adapter).
 */
const meta = {
  title: 'Components/weather/WeatherForecastViews',
  component: HourlyForecast,
  args: { day: weatherGradient.days[0]! },
  decorators: [(Story) => <Box sx={{ maxWidth: 900 }}><Story /></Box>],
} satisfies Meta<typeof HourlyForecast>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Hourly: Story = {};

export const Week: Story = { render: () => <WeekForecast days={weatherGradient.days} /> };

/** A day without a best window shows a calm dash. */
export const WeekNoWindow: Story = {
  render: () => <WeekForecast days={weatherGradient.days.map((day) => ({ ...day, bestWindowStart: '' }))} />,
};
