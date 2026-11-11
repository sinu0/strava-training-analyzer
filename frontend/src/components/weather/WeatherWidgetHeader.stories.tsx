import { Box } from '@mui/material';
import { fn } from 'storybook/test';

import { currentWeather, rainyWeather } from '@/storybook/fixtures/weather';

import WeatherWidgetHeader from './WeatherWidgetHeader';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Hero header of the weather widget: cyclist illustration for the conditions, location, current
 * temperature, wind and precipitation, outdoor-score badge and a settings button that opens the
 * location menu. Used in `pages/WeatherPage.tsx`.
 *
 * Key props: current conditions (`temperature` °C, `windSpeed` km/h, `precipitation` mm,
 * `weatherCode`, `outdoorScore` 0–100), `cyclistType` (illustration, see `getCyclistType`),
 * `onOpenSettings(event)` — anchor for `WeatherLocationMenu`.
 *
 * Do: derive `cyclistType` with `getCyclistType`. Don't: hard-code score colours — they come from
 * `getScoreColor`.
 */
const meta = {
  title: 'Components/weather/WeatherWidgetHeader',
  component: WeatherWidgetHeader,
  args: {
    locationName: 'Kraków',
    weatherDescription: currentWeather.weatherDescription,
    temperature: currentWeather.temperature,
    weatherCode: currentWeather.weatherCode,
    windSpeed: currentWeather.windSpeed,
    precipitation: currentWeather.precipitation,
    outdoorScore: currentWeather.outdoorScore,
    cyclistType: 'partly_cloudy',
    onOpenSettings: fn(),
  },
  argTypes: {
    cyclistType: {
      control: 'select',
      options: ['sunny', 'rainy', 'windy', 'snowy', 'foggy', 'night_clear', 'cloudy', 'stormy', 'partly_cloudy', 'hot'],
    },
  },
  decorators: [(Story) => <Box sx={{ maxWidth: 560 }}><Story /></Box>],
} satisfies Meta<typeof WeatherWidgetHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Rainy: Story = {
  args: {
    weatherDescription: rainyWeather.weatherDescription,
    temperature: rainyWeather.temperature,
    weatherCode: rainyWeather.weatherCode,
    windSpeed: rainyWeather.windSpeed,
    precipitation: rainyWeather.precipitation,
    outdoorScore: rainyWeather.outdoorScore,
    cyclistType: 'rainy',
  },
};
