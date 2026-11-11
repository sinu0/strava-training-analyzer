/**
 * Shared demo data for `src/ui` stories: realistic cycling numbers (power, TSS, CTL/ATL/TSB, km, HR).
 * Colours are never stored here — stories read them from the active theme's tokens.
 */
import { getThemeTokens, type AppThemeTokens } from '@/theme/theme';
import type { PowerProfileSegment } from '@/ui';
import { getCyclingHeroIllustrationPath } from '@/utils/illustrationAssets';

/** The app's "no data" form: a missing value is shown as a dash, never as 0. */
export const NO_DATA = '—';

/** Chart colours are mode-independent; use as `args` defaults where a colour prop is required. */
export const CHART = getThemeTokens('dark').chart;

export const HERO_IMAGE = { src: getCyclingHeroIllustrationPath('today'), alt: 'Cyclist on an empty road at sunrise' };
export const HERO_IMAGE_ROUTES = { src: getCyclingHeroIllustrationPath('routes'), alt: 'Road climbing through mountains' };

export const RIDE = {
  name: 'Sweet spot 3×12',
  distanceKm: '57.5',
  elevationM: '186',
  duration: '2:06',
  avgPowerW: '214',
  normalizedPowerW: '231',
  tss: '84',
  avgHr: '142',
  kcal: '1 284',
} as const;

export const LOAD = { ctl: '31.6', atl: '40.0', tsb: '-14.2' } as const;

/** CTL over the last six weeks, one value per 3 days. */
export const CTL_TREND = [24.1, 24.8, 25.6, 26.0, 27.3, 28.1, 27.6, 28.9, 29.8, 30.4, 30.1, 31.0, 31.6, 31.2];

/** Daily TSS of the last two weeks for dot charts. */
export const DAILY_TSS = [62, 0, 84, 45, 0, 120, 95, 58, 0, 74, 88, 0, 142, 60].map((value, day) => ({
  id: `d${day}`,
  value,
  label: `${value} TSS`,
}));

/** Interval workout profile as zone segments (warm-up, 3×12 sweet spot, cool-down). */
export function workoutSegments(tokens: AppThemeTokens = getThemeTokens('dark')) {
  const zone = tokens.chart.zone;
  return [
    { weight: 15, color: zone.Z2, label: 'Z2 warm-up' },
    { weight: 12, color: zone.Z4, label: 'Z4 12 min' },
    { weight: 5, color: zone.Z1, label: 'Z1 5 min' },
    { weight: 12, color: zone.Z4, label: 'Z4 12 min' },
    { weight: 5, color: zone.Z1, label: 'Z1 5 min' },
    { weight: 12, color: zone.Z4, label: 'Z4 12 min' },
    { weight: 10, color: zone.Z1, label: 'Z1 cool-down' },
  ];
}

/** The same 3×12 sweet spot as `PowerProfileThumb` segments (level = % FTP). */
export const WORKOUT_PROFILE: PowerProfileSegment[] = [
  { durationSec: 900, level: 62, zone: 'Z2' },
  { durationSec: 720, level: 91, zone: 'Z4' },
  { durationSec: 300, level: 50, zone: 'Z1' },
  { durationSec: 720, level: 91, zone: 'Z4' },
  { durationSec: 300, level: 50, zone: 'Z1' },
  { durationSec: 720, level: 91, zone: 'Z4' },
  { durationSec: 600, level: 45, zone: 'Z1' },
];

export const noop = () => undefined;
