import { defineMessages } from '@/i18n';
import type {
  GradientDay,
  HourScore,
  WeatherData,
  WeatherGradient,
  WeatherScoringProfile,
} from '@/types/analytics';
import { localDate } from '@/utils/localDate';

const { t } = defineMessages({
  pl: {
    rideNow: 'Jedź teraz',
    rideNowDetail: 'Warunki już są dobre. Aktualna ocena to {score}/100.',
    windowNow: 'Najlepsze okno dnia trwa do {end}, ocena {score}/100.',
    waitUntil: 'Poczekaj do {time}',
    waitDetail: 'Najlepsze okno daje dziś {score}/100.',
    indoor: 'Rozważ trenażer lub lżejszy dzień',
    indoorDetail: 'Najlepsze okno nie przebija dziś sensownego progu ({score}/100).',
    indoorNoScoreDetail: 'Brak danych pogodowych, żeby ocenić okno na dziś.',
    same: 'Tu i w lokalizacji {location} warunki są praktycznie takie same.',
    better: { other: 'Tu jest o {diff} pkt lepiej niż w lokalizacji {location}.' },
    worse: { other: 'Tu jest o {diff} pkt trudniej niż w lokalizacji {location}.' },
  },
  en: {
    rideNow: 'Ride now',
    rideNowDetail: 'Conditions are already good. Current score is {score}/100.',
    windowNow: "Today's best window lasts until {end}, score {score}/100.",
    waitUntil: 'Wait until {time}',
    waitDetail: 'The best window today scores {score}/100.',
    indoor: 'Consider indoor or an easier day',
    indoorDetail: 'The best window today does not clear a sensible threshold ({score}/100).',
    indoorNoScoreDetail: 'No weather data to judge a window for today.',
    same: 'Conditions here and in {location} are practically the same.',
    better: { one: 'It is better here than in {location} by {diff} pt.', other: 'It is better here than in {location} by {diff} pts.' },
    worse: { one: 'It is harder here than in {location} by {diff} pt.', other: 'It is harder here than in {location} by {diff} pts.' },
  },
});

export const defaultWeatherScoringProfile: WeatherScoringProfile = {
  rideWindowStartHour: 6,
  rideWindowEndHour: 21,
  idealTemperatureMin: 12,
  idealTemperatureMax: 22,
  acceptableTemperatureMin: 7,
  acceptableTemperatureMax: 28,
  comfortableWindMax: 12,
  riskyWindMax: 22,
  drizzleMmMax: 0.2,
  rainMmMax: 1.2,
  temperatureWeight: 30,
  windWeight: 20,
  precipitationWeight: 30,
  conditionWeight: 20,
};

function parseHourLabel(hour: string): number {
  return Number.parseInt(hour.split(':')[0] ?? '0', 10);
}

function normalizeWeights(profile: WeatherScoringProfile) {
  const total =
    profile.temperatureWeight +
    profile.windWeight +
    profile.precipitationWeight +
    profile.conditionWeight;

  return total > 0 ? total : 100;
}

function scoreTemperature(
  temperature: number,
  profile: WeatherScoringProfile,
) {
  if (temperature >= profile.idealTemperatureMin && temperature <= profile.idealTemperatureMax) {
    return profile.temperatureWeight;
  }
  if (
    temperature >= profile.acceptableTemperatureMin &&
    temperature <= profile.acceptableTemperatureMax
  ) {
    return Math.round(profile.temperatureWeight * 0.62);
  }
  return 0;
}

function scoreWind(windSpeed: number, profile: WeatherScoringProfile) {
  if (windSpeed <= profile.comfortableWindMax) {
    return profile.windWeight;
  }
  if (windSpeed <= profile.riskyWindMax) {
    return Math.round(profile.windWeight * 0.45);
  }
  return 0;
}

function scorePrecipitation(
  precipitation: number,
  profile: WeatherScoringProfile,
) {
  if (precipitation <= profile.drizzleMmMax) {
    return profile.precipitationWeight;
  }
  if (precipitation <= profile.rainMmMax) {
    return Math.round(profile.precipitationWeight * 0.3);
  }
  return 0;
}

function scoreCondition(weatherCode: number, profile: WeatherScoringProfile) {
  if (weatherCode <= 3) {
    return profile.conditionWeight;
  }
  if (weatherCode <= 48) {
    return Math.round(profile.conditionWeight * 0.65);
  }
  if (weatherCode <= 67) {
    return Math.round(profile.conditionWeight * 0.22);
  }
  if (weatherCode <= 86) {
    return Math.round(profile.conditionWeight * 0.1);
  }
  return 0;
}

function scoreHour(hour: Pick<HourScore, 'temperature' | 'windSpeed' | 'precipitation' | 'weatherCode'>, profile: WeatherScoringProfile) {
  const weightsTotal = normalizeWeights(profile);
  const rawScore =
    scoreTemperature(hour.temperature, profile) +
    scoreWind(hour.windSpeed, profile) +
    scorePrecipitation(hour.precipitation, profile) +
    scoreCondition(hour.weatherCode, profile);

  return Math.round((rawScore / weightsTotal) * 100);
}

function scoreCurrent(current: WeatherData, profile: WeatherScoringProfile) {
  return scoreHour(
    {
      temperature: current.temperature,
      windSpeed: current.windSpeed,
      precipitation: current.precipitation,
      weatherCode: current.weatherCode,
    },
    profile,
  );
}

/** `fromHour`: today's best window cannot start in an hour that is already over. */
function adaptDay(day: GradientDay, profile: WeatherScoringProfile, fromHour = 0): GradientDay {
  const hourlyScores = day.hourlyScores.map((hour) => ({
    ...hour,
    score: scoreHour(hour, profile),
  }));

  const windowStart = Math.min(profile.rideWindowStartHour, profile.rideWindowEndHour);
  const windowEnd = Math.max(profile.rideWindowStartHour, profile.rideWindowEndHour);
  const relevantHours = hourlyScores.filter((hour) => {
    const value = parseHourLabel(hour.hour);
    return value >= windowStart && value <= windowEnd;
  });

  const dailyScore =
    relevantHours.length > 0
      ? Math.round(relevantHours.reduce((sum, hour) => sum + hour.score, 0) / relevantHours.length)
      : 0;

  const windowHours = relevantHours.filter((hour) => parseHourLabel(hour.hour) >= fromHour);
  let bestWindowStart = windowHours[0]?.hour ?? day.bestWindowStart;
  let bestWindowEnd = windowHours[1]?.hour ?? day.bestWindowEnd;
  let bestWindowScore = 0;

  for (let index = 0; index < windowHours.length - 1; index += 1) {
    const current = windowHours[index];
    const next = windowHours[index + 1];
    if (!current || !next) {
      continue;
    }

    const score = Math.round((current.score + next.score) / 2);
    if (score > bestWindowScore) {
      bestWindowScore = score;
      bestWindowStart = current.hour;
      bestWindowEnd = `${String(parseHourLabel(next.hour) + 1).padStart(2, '0')}:00`;
    }
  }

  return {
    ...day,
    dailyScore,
    bestWindowStart,
    bestWindowEnd,
    bestWindowScore,
    hourlyScores,
  };
}

export function adaptWeatherGradientForProfile(
  gradient: WeatherGradient,
  profile: WeatherScoringProfile,
  now: Date = new Date(),
): WeatherGradient {
  const today = localDate(now);
  const days = gradient.days.map((day) => adaptDay(day, profile, day.date === today ? now.getHours() : 0));

  return {
    ...gradient,
    current: gradient.current ? { ...gradient.current, outdoorScore: scoreCurrent(gradient.current, profile) } : null,
    days,
  };
}

/** `fromHour`: the current hour; a window that has started is not worth waiting for. */
export function buildWeatherDecision(gradient: WeatherGradient, fromHour = 0) {
  const today = gradient.days[0];
  const currentScore = gradient.current?.outdoorScore;
  const bestScore = today?.bestWindowScore ?? currentScore;

  if (currentScore != null && currentScore >= 75) {
    return {
      variant: 'ride-now' as const,
      title: t('rideNow'),
      detail: t('rideNowDetail', { score: currentScore }),
    };
  }

  if (bestScore != null && bestScore >= 70 && today?.bestWindowStart) {
    if (parseHourLabel(today.bestWindowStart) <= fromHour) {
      return {
        variant: 'ride-now' as const,
        title: t('rideNow'),
        detail: t('windowNow', { end: today.bestWindowEnd, score: bestScore }),
      };
    }
    return {
      variant: 'wait' as const,
      title: t('waitUntil', { time: today.bestWindowStart }),
      detail: t('waitDetail', { score: bestScore }),
    };
  }

  return {
    variant: 'indoor' as const,
    title: t('indoor'),
    detail: bestScore == null ? t('indoorNoScoreDetail') : t('indoorDetail', { score: bestScore }),
  };
}

export function buildWeatherComparison(
  selected: WeatherGradient | undefined,
  baseline: WeatherGradient | undefined,
) {
  if (!selected?.current || !baseline?.current) {
    return null;
  }

  const diff = selected.current.outdoorScore - baseline.current.outdoorScore;
  if (diff === 0) {
    return t('same', { location: baseline.locationName });
  }

  return t(diff > 0 ? 'better' : 'worse', { location: baseline.locationName, diff: Math.abs(diff), count: Math.abs(diff) });
}
