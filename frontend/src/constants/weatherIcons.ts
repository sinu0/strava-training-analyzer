export type WeatherIconKind = 'sunny' | 'cloud' | 'rain' | 'snow' | 'storm';

export interface WeatherIconConfig {
  kind: WeatherIconKind;
}

const WEATHER_ICON_RULES: Array<{
  matches: (code: number) => boolean;
  config: WeatherIconConfig;
}> = [
  { matches: (code) => code <= 1, config: { kind: 'sunny' } },
  { matches: (code) => code <= 3, config: { kind: 'cloud' } },
  { matches: (code) => code >= 95, config: { kind: 'storm' } },
  { matches: (code) => code >= 71, config: { kind: 'snow' } },
  { matches: (code) => code >= 51, config: { kind: 'rain' } },
];

const DEFAULT_WEATHER_ICON: WeatherIconConfig = { kind: 'cloud' };

export function getWeatherIconConfig(code: number): WeatherIconConfig {
  return WEATHER_ICON_RULES.find((rule) => rule.matches(code))?.config ?? DEFAULT_WEATHER_ICON;
}
