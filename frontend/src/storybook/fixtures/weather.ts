import type { GradientDay, HourScore, WeatherData, WeatherGradient, WeatherLocation, WeatherScoringProfile } from '@/types/analytics';
import { localDate } from '@/utils/localDate';

export const currentWeather: WeatherData = {
  temperature: 17.4, windSpeed: 11, precipitation: 0, weatherCode: 2,
  weatherDescription: 'Partly cloudy', outdoorScore: 78, warnings: [],
};

export const rainyWeather: WeatherData = {
  temperature: 9.1, windSpeed: 27, precipitation: 3.4, weatherCode: 63,
  weatherDescription: 'Moderate rain', outdoorScore: 18, warnings: ['Strong gusts in the afternoon'],
};

const hours = (peak: number): HourScore[] => Array.from({ length: 24 }, (_, h) => ({
  hour: `${String(h).padStart(2, '0')}:00`,
  score: Math.max(5, Math.round(peak - Math.abs(h - 14) * 6)),
  temperature: 8 + Math.round(10 * Math.sin((Math.PI * Math.max(0, h - 5)) / 18)),
  windSpeed: 8 + (h % 5), precipitation: 0, weatherCode: h > 6 && h < 19 ? 1 : 0, humidity: 60,
  sunrise: '06:41', sunset: '16:12',
}));

// Dates relative to today: the forecast views highlight the day that matches the current date.
const day = (offset: number, overrides: Partial<GradientDay> = {}): GradientDay => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return {
    date: localDate(date), dailyScore: 74, bestWindowStart: '11:00', bestWindowEnd: '15:00', bestWindowScore: 86,
    tempMin: 7, tempMax: 18, precipitationSum: 0, windSpeedMax: 14, weatherCode: 2,
    weatherDescription: 'Partly cloudy', hourlyScores: hours(88), ...overrides,
  };
};

export const weatherGradient: WeatherGradient = {
  locationName: 'Kraków',
  current: currentWeather,
  days: [
    day(0), day(1, { dailyScore: 52, weatherCode: 3, weatherDescription: 'Overcast', hourlyScores: hours(60) }),
    day(2, { dailyScore: 21, weatherCode: 63, weatherDescription: 'Moderate rain', precipitationSum: 8.2, windSpeedMax: 31, hourlyScores: hours(25) }),
    day(3), day(4, { dailyScore: 88, weatherCode: 0, weatherDescription: 'Clear sky', tempMax: 21 }), day(5), day(6),
  ],
};

export const weatherLocations: WeatherLocation[] = [
  { id: 'loc-1', name: 'Kraków', latitude: 50.0614, longitude: 19.9366, active: true },
  { id: 'loc-2', name: 'Zakopane', latitude: 49.2992, longitude: 19.9496, active: false },
  { id: 'loc-3', name: 'Ojców', latitude: 50.2106, longitude: 19.8283, active: false },
];

export const weatherScoringProfile: WeatherScoringProfile = {
  rideWindowStartHour: 7, rideWindowEndHour: 20, idealTemperatureMin: 15, idealTemperatureMax: 24,
  acceptableTemperatureMin: 5, acceptableTemperatureMax: 32, comfortableWindMax: 20, riskyWindMax: 35,
  drizzleMmMax: 0.5, rainMmMax: 2, temperatureWeight: 30, windWeight: 30, precipitationWeight: 30, conditionWeight: 10,
};
