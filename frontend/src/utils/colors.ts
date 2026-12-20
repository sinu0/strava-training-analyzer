import { tokens } from '@/theme/theme';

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

export const WEATHER_SCORE_COLORS = tokens.weather.score;
export const WEATHER_ICON_COLORS = tokens.weather.icon;

/** Workout profiles use the same zone palette as every other zone view (one source: theme tokens). */
export const TRAINING_ZONE_COLORS = tokens.chart.zone;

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
