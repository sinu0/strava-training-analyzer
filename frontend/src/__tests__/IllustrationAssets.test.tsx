import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import WeatherConditionIcon from '@/components/weather/WeatherConditionIcon';
import WeatherWidgetHeader from '@/components/weather/WeatherWidgetHeader';
import { getWeatherIllustrationPath, getWeatherUiIconPath } from '@/utils/illustrationAssets';

import theme from '../theme/theme';

function renderWithTheme(ui: Parameters<typeof render>[0]) {
  return render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
}

describe('illustration assets', () => {

  it('returns png asset paths for weather illustrations', () => {
    expect(getWeatherIllustrationPath('sunny')).toBe('/illustrations/weather-sunny.png');
    expect(getWeatherIllustrationPath('night_clear')).toBe('/illustrations/weather-night.png');
  });

  it('returns svg asset paths for editorial weather ui icons', () => {
    expect(getWeatherUiIconPath('sunny')).toBe('/illustrations/weather-ui-sunny.svg');
    expect(getWeatherUiIconPath('cloud')).toBe('/illustrations/weather-ui-cloud.svg');
    expect(getWeatherUiIconPath('rain')).toBe('/illustrations/weather-ui-rain.svg');
    expect(getWeatherUiIconPath('snow')).toBe('/illustrations/weather-ui-snow.svg');
    expect(getWeatherUiIconPath('storm')).toBe('/illustrations/weather-ui-storm.svg');
  });

  it('returns png paths for new weather types', () => {
    expect(getWeatherIllustrationPath('cloudy')).toBe('/illustrations/weather-cloudy.png');
    expect(getWeatherIllustrationPath('stormy')).toBe('/illustrations/weather-stormy.png');
    expect(getWeatherIllustrationPath('partly_cloudy')).toBe(
      '/illustrations/weather-partly-cloudy.png',
    );
    expect(getWeatherIllustrationPath('hot')).toBe('/illustrations/weather-hot.png');
  });

  it('renders weather hero with matching weather illustration', () => {
    renderWithTheme(
      <WeatherWidgetHeader
        locationName="Kraków"
        weatherDescription="Słonecznie"
        temperature={19}
        weatherCode={1}
        windSpeed={14}
        precipitation={0}
        outdoorScore={86}
        cyclistType="sunny"
        onOpenSettings={() => {}}
      />,
    );

    expect(screen.getByRole('img', { name: 'Pogoda: sunny' }).getAttribute('src')).toBe(
      '/illustrations/weather-sunny.png',
    );
  });

  it('renders weather condition icon with matching ui asset', () => {
    renderWithTheme(<WeatherConditionIcon code={63} />);

    expect(screen.getByRole('img', { name: 'Ikona pogody: rain' }).getAttribute('src')).toBe(
      '/illustrations/weather-ui-rain.svg',
    );
  });
});
