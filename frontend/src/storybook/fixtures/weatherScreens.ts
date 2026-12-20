import type { GradientDay, WeatherGradient, WeatherLocation } from '@/types/analytics';
import { localDate } from '@/utils/localDate';

/** Demo data for /weather (features/weather/useWeather hooks). A crisp November week around Kraków. */
export const weatherLocations: WeatherLocation[] = [
  { id: 'loc-1', name: 'Kraków', latitude: 50.0614, longitude: 19.9366, active: true },
  { id: 'loc-2', name: 'Zakopane', latitude: 49.2992, longitude: 19.9496, active: false },
];

function day(offset: number, base: { tempMin: number; tempMax: number; rain: number; wind: number; code: number; description: string }): GradientDay {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const hourlyScores = Array.from({ length: 24 }, (_, hour) => {
    const warmth = Math.sin(((hour - 6) / 24) * Math.PI * 2);
    return {
      hour: `${String(hour).padStart(2, '0')}:00`,
      score: Math.max(5, Math.round(60 + warmth * 25 - base.rain * 6)),
      temperature: Math.round((base.tempMin + (base.tempMax - base.tempMin) * Math.max(0, warmth)) * 10) / 10,
      windSpeed: base.wind + (hour % 5),
      precipitation: hour >= 15 && hour <= 18 ? base.rain / 4 : 0,
      weatherCode: base.code,
      humidity: 70 + (hour % 6) * 3,
      sunrise: '06:52',
      sunset: '16:08',
    };
  });
  return {
    date: localDate(date), dailyScore: Math.round(75 - base.rain * 8 - base.wind / 2),
    bestWindowStart: '10:00', bestWindowEnd: '14:00', bestWindowScore: Math.round(85 - base.rain * 5),
    tempMin: base.tempMin, tempMax: base.tempMax, precipitationSum: base.rain, windSpeedMax: base.wind + 4,
    weatherCode: base.code, weatherDescription: base.description, hourlyScores,
  };
}

export function weatherGradient(locationName = 'Kraków'): WeatherGradient {
  return {
    locationName,
    current: { temperature: 9.4, windSpeed: 12, precipitation: 0, weatherCode: 2, weatherDescription: 'Częściowe zachmurzenie', outdoorScore: 74, warnings: [] },
    days: [
      day(0, { tempMin: 3, tempMax: 11, rain: 0, wind: 10, code: 2, description: 'Częściowe zachmurzenie' }),
      day(1, { tempMin: 5, tempMax: 12, rain: 0.4, wind: 14, code: 3, description: 'Pochmurno' }),
      day(2, { tempMin: 6, tempMax: 10, rain: 6.5, wind: 22, code: 63, description: 'Umiarkowany deszcz' }),
      day(3, { tempMin: 2, tempMax: 8, rain: 1.2, wind: 18, code: 61, description: 'Lekki deszcz' }),
      day(4, { tempMin: 0, tempMax: 9, rain: 0, wind: 8, code: 0, description: 'Bezchmurnie' }),
      day(5, { tempMin: 1, tempMax: 10, rain: 0, wind: 9, code: 1, description: 'Przeważnie słonecznie' }),
      day(6, { tempMin: 3, tempMax: 9, rain: 2.4, wind: 16, code: 80, description: 'Przelotne opady' }),
    ],
  };
}

/** Seeds: `['weatherLocations']`, `['weatherGradient',name]`, `['weatherPointGradient',lat,lon,label]` (point = active location). */
export function weatherQueries(empty = false): Array<[readonly unknown[], unknown]> {
  if (empty) return [[['weatherLocations'], []]];
  const active = weatherLocations[0];
  if (!active) return [];
  return [
    [['weatherLocations'], weatherLocations],
    [['weatherGradient', active.name], weatherGradient(active.name)],
    [['weatherPointGradient', active.latitude, active.longitude, active.name], weatherGradient(active.name)],
  ];
}
