import AcUnitRoundedIcon from '@mui/icons-material/AcUnitRounded';
import CloudOutlinedIcon from '@mui/icons-material/CloudOutlined';
import EventOutlinedIcon from '@mui/icons-material/EventOutlined';
import GrainRoundedIcon from '@mui/icons-material/GrainRounded';
import HotelOutlinedIcon from '@mui/icons-material/HotelOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import ThunderstormOutlinedIcon from '@mui/icons-material/ThunderstormOutlined';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import { Typography } from '@mui/material';

import { getWeatherIconConfig, type WeatherIconKind } from '@/constants/weatherIcons';
import type { fitnessMessages } from '@/features/fitness/messages';
import type { Forecast, TrainingState } from '@/features/fitness/types';
import type { WeatherGradient } from '@/types/analytics';
import { EmptyValue, type PowerProfileSegment, type Tone } from '@/ui';

import { breakWeeks, readinessBand, type ReadinessBand } from './todayState';

import type { todayMessages } from './messages';
import type { TodayFigure, TodayResponse, TodayViewModel } from './types';

// shortcut: placeholder backdrop until the ChatGPT illustration (docs/design/redesign/v2/PROMPTS.md, illu-today) lands
export const TODAY_BACKDROP = '/illustrations/v4/hero-today-road.webp';

export interface TodayModelInput {
  data: TodayResponse;
  /** Translators of the active language (`todayMessages.useT()`, `fitnessMessages.useT()`). */
  t: ReturnType<typeof todayMessages.useT>;
  f: ReturnType<typeof fitnessMessages.useT>;
  /** Screen title (the navigation label "Dzisiaj"). */
  title: string;
  locale: string;
  readinessScore?: number | null;
  /** Power profile of `data.nextTraining`. */
  nextProfile: PowerProfileSegment[];
  trainingState?: TrainingState | null;
  /** Weekly TSS, oldest first. */
  weeklyLoad: number[];
  weather?: WeatherGradient | null;
  /** Next ride's cardiac-cost forecast (`useForecast`); null when the model stage has not run. */
  forecast?: Forecast | null;
}

const BAND_TONE: Record<ReadinessBand, Tone> = { good: 'success', moderate: 'warning', low: 'error' };
const STATES = ['POSITIVE_ADAPTATION', 'OVERREACHING_SUSPECTED', 'ACUTE_FATIGUE', 'LOWER_HR_UNCONFIRMED', 'NEUTRAL', 'UNKNOWN'] as const;
type State = (typeof STATES)[number];
const STATE_TONE: Partial<Record<State, Tone>> = {
  POSITIVE_ADAPTATION: 'success', OVERREACHING_SUSPECTED: 'error', ACUTE_FATIGUE: 'warning', LOWER_HR_UNCONFIRMED: 'info',
};
const ALGORITHMS = ['busso', 'banister', 'lightgbm', 'gru', 'mean', 'persistence'] as const;
type Algorithm = (typeof ALGORITHMS)[number];
export const FITNESS_ANALYSIS = '/analytics?tab=fitness';
const WEATHER_ICON: Record<WeatherIconKind, typeof CloudOutlinedIcon> = {
  sunny: WbSunnyOutlinedIcon, cloud: CloudOutlinedIcon, rain: GrainRoundedIcon, snow: AcUnitRoundedIcon, storm: ThunderstormOutlinedIcon,
};

const number = (locale: string, value: number, digits = 1) =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
const signed = (locale: string, value: number | null | undefined) => (value == null ? null
  : new Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'exceptZero' }).format(value));
const dayLabel = (locale: string, date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });

function duration(seconds?: number | null): { value: string; unit: string } | null {
  if (!seconds) return null;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return hours > 0 ? { value: `${hours} h ${minutes}`, unit: 'min' } : { value: String(minutes), unit: 'min' };
}

/** "10:00" from "10:00" or an ISO date-time. */
const clock = (hour: string) => (hour.length > 5 ? hour.slice(11, 16) : hour);

/** Maps the Today data sources onto the display-ready `TodayViewModel` (pure; `TodayPage` feeds it from the hooks). */
export function buildTodayModel(input: TodayModelInput): TodayViewModel {
  const { data, locale, readinessScore, nextProfile, trainingState, weeklyLoad, weather, forecast: prediction, t, f } = input;
  const weeksOff = breakWeeks(data.asOf, data.lastActivity?.startedAt);
  const band = readinessBand(readinessScore);
  const rec = data.recommendation;
  const needsInput = rec?.decision === 'NEEDS_INPUT';
  const workoutToday = data.nextTraining?.date === data.asOf ? data.nextTraining : null;
  const missing = <EmptyValue label={t('lastActivity.noValue')} />;

  const recommendation: TodayViewModel['recommendation'] = {
    eyebrow: t('hero.eyebrow'),
    title: needsInput ? t('decision.setAvailability') : rec?.decision === 'REST' ? t('decision.rest') : rec?.sessionType ?? t('decision.fillDataFirst'),
    body: rec?.description ?? t('decision.description'),
    facts: [
      ...(rec?.durationMinutes != null ? [{ key: 'duration', label: t('decision.sessionDuration'), value: String(rec.durationMinutes), unit: 'min' }] : []),
      ...(rec?.targetTss != null ? [{ key: 'tss', label: t('decision.loadTarget'), value: String(Math.round(rec.targetTss)), unit: 'TSS' }] : []),
    ],
    profile: workoutToday && nextProfile.length ? nextProfile : undefined,
    profileLabel: workoutToday ? t('hero.profileLabel', { name: workoutToday.plannedType }) : undefined,
    primary: workoutToday
      ? { label: t('hero.startOnTrainer'), to: `/training/workouts/${workoutToday.id}` }
      : { label: needsInput ? t('decision.setGoalAndAvailability') : t('decision.openPlan'), to: needsInput ? '/training?tab=context' : '/training' },
    secondary: workoutToday ? { label: t('decision.openPlan'), to: '/training' } : undefined,
  };

  const stateKey = STATES.find((item) => item === trainingState?.state) ?? 'UNKNOWN';
  const stateDate = trainingState?.date ? new Date(`${trainingState.date}T12:00:00Z`).toLocaleDateString(locale) : null;
  const signal = (key: string, value: string | null, unit?: string, hint?: string): TodayFigure =>
    ({ key, label: f(`state.signals.${key as 'cardiac'}`), value: value ?? '—', unit: value == null ? undefined : unit, hint });
  const state: TodayViewModel['state'] = trainingState ? {
    title: f('state.title'),
    description: f(`state.advice.${stateKey}`),
    figures: [
      signal('cardiac', signed(locale, trainingState.cardiacCostBpm), 'bpm', stateDate ? f('state.asOf', { date: stateDate }) : undefined),
      signal('rpe', signed(locale, trainingState.rpeResidual)),
      signal('form', signed(locale, trainingState.formPct), '%'),
      signal('wellness', signed(locale, trainingState.wellness)),
    ],
    verdict: { label: f(`state.states.${stateKey}`), tone: STATE_TONE[stateKey] ?? 'neutral' },
    trend: weeklyLoad,
    trendLabel: t('trainingState.weeklyLoad', { count: weeklyLoad.length, from: weeklyLoad[0] ?? 0, to: weeklyLoad[weeklyLoad.length - 1] ?? 0 }),
  } : null;

  const ride = data.lastActivity;
  const time = duration(ride?.movingTimeSec);
  const lastRide: TodayViewModel['lastRide'] = ride ? {
    eyebrow: t('widgetTitles.lastActivity'),
    title: ride.name,
    figures: [
      { key: 'distance', label: t('lastActivity.distance'), value: ride.distanceM ? number(locale, ride.distanceM / 1000) : '—', unit: ride.distanceM ? 'km' : undefined },
      { key: 'elevation', label: t('lastActivity.elevationGain'), value: ride.elevationGainM ? String(Math.round(ride.elevationGainM)) : '—', unit: ride.elevationGainM ? 'm' : undefined },
      { key: 'time', label: t('lastActivity.rideTime'), value: time?.value ?? '—', unit: time?.unit },
    ],
    details: { label: t('lastActivity.seeDetails'), to: `/activities/${ride.id}` },
  } : null;

  const form = data.load?.form;
  const formVerdict = form == null ? null : form >= 5 ? { label: t('recovery.freshness'), tone: 'success' as const }
    : form >= -10 ? { label: t('recovery.balance'), tone: 'info' as const } : { label: t('recovery.recovering'), tone: 'warning' as const };
  const load: TodayViewModel['load'] = data.load ? {
    title: t('widgetTitles.load'),
    verdict: formVerdict ?? undefined,
    figures: [
      { key: 'ctl', label: 'CTL', value: String(Math.round(data.load.ctl42)) },
      { key: 'atl', label: 'ATL', value: String(Math.round(data.load.atl7)) },
      { key: 'tsb', label: 'TSB', value: new Intl.NumberFormat(locale, { maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(data.load.form) },
    ],
  } : null;

  const next = data.nextTraining;
  const nextWorkout: TodayViewModel['nextWorkout'] = next ? {
    title: t('widgetTitles.nextWorkout'),
    date: dayLabel(locale, next.date),
    name: next.plannedType,
    meta: [next.plannedDurationMin != null ? `${next.plannedDurationMin} min` : null, next.plannedTss != null ? `${Math.round(next.plannedTss)} TSS` : null]
      .filter(Boolean).join('  •  '),
    profile: nextProfile,
    to: `/training/workouts/${next.id}`,
  } : null;

  const day = weather?.days[0];
  const hourOf = (value: string) => Number(clock(value).slice(0, 2));
  const tiles = (day?.hourlyScores ?? []).filter((hour) => { const h = hourOf(hour.hour); return h >= 8 && h <= 18 && h % 2 === 0; }).slice(0, 6);
  // the strip shows even hours: mark the first one inside the best window
  const best = day ? tiles.findIndex((hour) => hourOf(hour.hour) >= hourOf(day.bestWindowStart) && hourOf(hour.hour) < hourOf(day.bestWindowEnd)) : -1;
  const weatherModel: TodayViewModel['weather'] = day ? {
    title: t('widgetTitles.weather'),
    windowLabel: t('weather.bestWindow'),
    window: `${clock(day.bestWindowStart)}–${clock(day.bestWindowEnd)}`,
    summary: t('weather.summary', { min: Math.round(day.tempMin), max: Math.round(day.tempMax), wind: Math.round(day.windSpeedMax), rain: number(locale, day.precipitationSum) }),
    hours: tiles.map((hour, index) => {
      const Icon = WEATHER_ICON[getWeatherIconConfig(hour.weatherCode).kind];
      const temp = Math.round(hour.temperature);
      return { hour: clock(hour.hour), icon: <Icon />, value: `${temp}°`, selected: index === best, ariaLabel: t('weather.hour', { hour: clock(hour.hour), temp }) };
    }),
    to: '/weather',
  } : null;

  const champion = ALGORITHMS.find((name) => name === prediction?.champion) as Algorithm | undefined;
  const forecast: TodayViewModel['forecast'] = prediction?.trusted && prediction.nextValue != null ? {
    title: t('forecast.title'),
    description: t('forecast.description'),
    figure: {
      key: 'forecast',
      label: prediction.nextDate ? t('forecast.label', { date: dayLabel(locale, prediction.nextDate) }) : t('forecast.title'),
      value: signed(locale, prediction.nextValue) ?? '—',
      unit: 'bpm',
      hint: f('forecast.nextHint'),
    },
    model: champion ? t('forecast.model', { name: f(`forecast.algorithms.${champion}`) }) : undefined,
    details: { label: t('forecast.details'), to: FITNESS_ANALYSIS },
  } : null;

  const reasons = [
    t(`confidence.${data.confidence.level}`),
    ...(data.dataStatus === 'AVAILABLE' ? [] : [t(`status.${data.dataStatus}`)]),
    ...data.evidence.map((item) => item.message),
    ...data.confidence.reasons,
  ];
  const afterBreak = weeksOff != null && form == null;
  const list: TodayViewModel['list'] = [
    {
      key: 'recovery', icon: <HotelOutlinedIcon />, label: t('widgetTitles.recovery'),
      description: afterBreak ? t('recovery.breakDescription') : form == null ? t('recovery.missingHistory') : t('recovery.formSummary', { form: number(locale, form) }),
      value: formVerdict ? <Typography variant="body2">{formVerdict.label}</Typography> : missing,
    },
    ...(load ? [] : [{ key: 'load', icon: <LayersOutlinedIcon />, label: t('widgetTitles.load'), description: t('load.noHistory'), value: missing }]),
    ...(nextWorkout ? [] : [{ key: 'next', icon: <EventOutlinedIcon />, label: t('widgetTitles.nextWorkout'), description: t('nextWorkout.noSession') }]),
    ...(prediction && !forecast ? [{ key: 'forecast', icon: <TimelineOutlinedIcon />, label: t('forecast.title'), description: f('forecast.notTrusted'), to: FITNESS_ANALYSIS }] : []),
    ...(weatherModel ? [] : [{ key: 'weather', icon: <CloudOutlinedIcon />, label: t('widgetTitles.weather'), description: t('weather.description'), to: '/weather' }]),
    { key: 'decision', icon: <InsightsOutlinedIcon />, label: t('widgetTitles.decision'), description: (reasons.length > 1 ? reasons : [...reasons, t('evidence.empty')]).join(' · ') },
  ];

  return {
    dateLabel: dayLabel(locale, data.asOf),
    title: input.title,
    lead: weeksOff != null ? t('breakVerdict', { count: weeksOff }) : t(`verdict.${band ?? 'none'}`),
    backdrop: TODAY_BACKDROP,
    readiness: {
      label: t('hero.readiness'),
      score: readinessScore ?? null,
      emptyLabel: weeksOff != null ? t('hero.afterBreak') : t('hero.noScore'),
      verdict: band ? { label: t(`hero.band.${band}`), tone: BAND_TONE[band] } : undefined,
    },
    recommendation,
    state,
    lastRide,
    list,
    load,
    weather: weatherModel,
    nextWorkout,
    forecast,
  };
}
