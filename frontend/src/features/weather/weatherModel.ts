import { formatDayName } from '@/features/weather/weatherWidgetUtils';
import { getLocale } from '@/i18n';
import type { WeatherGradient } from '@/types/analytics';
import { buildWeatherComparison, buildWeatherDecision } from '@/utils/weatherScoring';

import type { weatherMessages } from './messages';

type Translate = ReturnType<typeof weatherMessages.useT>;

export interface WeatherPoint { lat: number; lon: number; label: string }

export interface WeatherViewModel {
  eyebrow: string;
  title: string;
  lead: string;
  /** Current conditions at the point; null while the point forecast loads. */
  current: {
    code: number;
    temperature: string;
    description: string;
    score: number;
    figures: Array<{ key: 'wind' | 'rain'; label: string; value: string; unit: string }>;
  } | null;
  decision: { title: string; body: string; warnings: string[] } | null;
  /** Today's ride hours (05–22) from now on, the whole day once they are over; null while loading. */
  hours: Array<{ hour: string; code: number; temperature: string; wind: string; score: number; best: boolean; ariaLabel: string }> | null;
  /** The week; null while loading. */
  week: Array<{ date: string; code: number | undefined; label: string; description: string; window: string | null; score: number; scoreLabel: string }> | null;
  /** "Label · 50.0614, 19.9366 · comparison with the saved location". */
  pointLine: string;
}

export interface WeatherModelInput {
  /** Forecast at the picked point, already rescored with the profile. */
  point?: WeatherGradient;
  /** Forecast at the active saved location, rescored the same way (comparison baseline); none when the point is that location. */
  active?: WeatherGradient;
  selected: WeatherPoint;
  /** Local date (YYYY-MM-DD) for the "today" row. */
  today: string;
  /** The current hour: today's list starts with it. */
  fromHour?: number;
  t: Translate;
}

const rain = (mm: number) => mm.toLocaleString(getLocale(), { maximumFractionDigits: 1 });
const inWindow = (hour: string, start?: string, end?: string) => !!start && !!end && hour >= start && hour < end;

/** Maps the point and location forecasts onto the display-ready `WeatherViewModel` (pure; `WeatherPage` feeds it). */
export function buildWeatherModel({ point, active, selected, today, fromHour = 0, t }: WeatherModelInput): WeatherViewModel {
  const decision = point ? buildWeatherDecision(point, fromHour) : null;
  const comparison = buildWeatherComparison(point, active);
  const day0 = point?.days[0];
  const day1 = point?.days[1];
  const current = point?.current;
  const rideHours = day0?.hourlyScores.filter((h) => h.hour >= '05:00' && h.hour <= '22:00') ?? [];
  const hoursLeft = rideHours.filter((h) => Number(h.hour.slice(0, 2)) >= fromHour);

  return {
    eyebrow: `${t('page.overline')} · ${point?.locationName ?? selected.label}`,
    title: t('page.title'),
    lead: decision ? `${decision.title}. ${decision.detail}` : t('page.subtitle'),
    current: current ? {
      code: current.weatherCode,
      temperature: `${Math.round(current.temperature)}°`,
      description: current.weatherDescription,
      score: current.outdoorScore,
      figures: [
        { key: 'wind', label: t('page.wind'), value: String(Math.round(current.windSpeed)), unit: 'km/h' },
        { key: 'rain', label: t('page.rain'), value: rain(current.precipitation), unit: 'mm' },
      ],
    } : null,
    decision: current ? {
      title: day0?.bestWindowStart ? t('page.bestWindowVerdict', { start: day0.bestWindowStart, end: day0.bestWindowEnd ?? '' }) : decision?.title ?? '',
      body: day1?.bestWindowStart
        ? day1.bestWindowScore != null
          ? t('page.tomorrowLine', { start: day1.bestWindowStart, end: day1.bestWindowEnd ?? '', score: day1.bestWindowScore })
          : t('page.tomorrowLineNoScore', { start: day1.bestWindowStart, end: day1.bestWindowEnd ?? '' })
        : t('page.subtitle'),
      warnings: current.warnings,
    } : null,
    hours: day0 ? (hoursLeft.length ? hoursLeft : rideHours).map((h) => ({
      hour: h.hour.slice(0, 2),
      code: h.weatherCode,
      temperature: `${Math.round(h.temperature)}°`,
      wind: `${Math.round(h.windSpeed)} km/h`,
      score: h.score,
      best: inWindow(h.hour, day0.bestWindowStart, day0.bestWindowEnd),
      ariaLabel: t('forecastViews.hourDetail', {
        hour: h.hour, score: h.score, temp: Math.round(h.temperature), wind: Math.round(h.windSpeed), rain: rain(h.precipitation),
      }),
    })) : null,
    week: point ? point.days.map((d) => ({
      date: d.date,
      code: d.weatherCode,
      label: d.date === today ? t('forecastViews.today') : formatDayName(d.date),
      description: d.tempMin != null && d.tempMax != null && d.windSpeedMax != null && d.precipitationSum != null
        ? t('forecastViews.dayDetail', { min: Math.round(d.tempMin), max: Math.round(d.tempMax), wind: Math.round(d.windSpeedMax), rain: rain(d.precipitationSum) })
        : d.weatherDescription ?? '',
      window: d.bestWindowStart ? `${d.bestWindowStart}–${d.bestWindowEnd ?? ''}` : null,
      score: d.dailyScore,
      scoreLabel: t('forecastViews.score', { score: d.dailyScore }),
    })) : null,
    pointLine: `${selected.label} · ${selected.lat.toFixed(4)}, ${selected.lon.toFixed(4)}${comparison ? ` · ${comparison}` : ''}`,
  };
}
