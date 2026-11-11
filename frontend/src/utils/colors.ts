import { alpha } from '@mui/material/styles';

import theme, { tokens } from '@/theme/theme';

export const STATUS_COLORS = tokens.status;

export const CHART_COLORS = {
  primary: tokens.chart.primary,
  secondary: tokens.chart.secondary,
  tertiary: tokens.chart.tertiary,
  grid: tokens.chart.grid,
  tooltip: tokens.chart.tooltip,
  tooltipText: tokens.chart.tooltipText,
  tickText: tokens.chart.tick,
  surface: tokens.chart.surface,
} as const;

export const ZONE_COLORS = tokens.chart.zone;
export const PMC_COLORS = tokens.chart.pmc;
export const LOAD_COLORS = tokens.chart.load;
export const SPORT_COLORS = tokens.sport;
export const WEATHER_SCORE_COLORS = tokens.weather.score;
export const WEATHER_METRIC_COLORS = tokens.weather.metric;
export const WEATHER_ICON_COLORS = tokens.weather.icon;

export const UI_COLORS = {
  backgroundDefault: theme.palette.background.default,
  backgroundPaper: theme.palette.background.paper,
  textPrimary: theme.palette.text.primary,
  textSecondary: theme.palette.text.secondary,
  divider: theme.palette.divider,
} as const;

export const COMMON_COLORS = {
  white: theme.palette.common.white,
  black: theme.palette.common.black,
} as const;

export const SURFACE_COLORS = {
  elevated: tokens.surfaceElevated,
  subtle: tokens.surfaceSubtle,
  muted: tokens.surfaceMuted,
  border: tokens.surfaceBorder,
  strongBorder: tokens.surfaceStrongBorder,
  hover: tokens.hoverOverlay,
  active: tokens.activeOverlay,
} as const;

export const BRAND_COLORS = tokens.brand;
export const GRADIENTS = tokens.gradients;

export const HEALTH_COLORS = {
  hrv: tokens.health.hrv,
  restingHeartRate: STATUS_COLORS.error,
  sleepScore: STATUS_COLORS.info,
  stress: STATUS_COLORS.warning,
  bodyBattery: tokens.health.bodyBattery,
} as const;

/** Workout profiles use the same zone palette as every other zone view (one source: theme tokens). */
export const TRAINING_ZONE_COLORS = ZONE_COLORS;

export const PROFILE_GRADIENTS = {
  hero: tokens.profileHero,
} as const;

export const ROUTE_HEATMAP_COLORS = tokens.map.densityStops;

export const ROUTE_COLORS = {
  waypointStart: tokens.map.waypointStart,
  waypointEnd: tokens.map.waypointEnd,
  path: STATUS_COLORS.accent,
  pathShadow: tokens.map.pathShadow,
  highlight: tokens.map.pathHighlight,
  alternative: tokens.map.alternative,
  elevation: STATUS_COLORS.info,
} as const;

export function alphaColor(color: string, opacity: number): string {
  return alpha(color, opacity);
}
