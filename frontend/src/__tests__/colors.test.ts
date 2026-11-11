import { describe, expect, it } from 'vitest';

import theme from '@/theme/theme';
import {
  CHART_COLORS,
  COMMON_COLORS,
  HEALTH_COLORS,
  PROFILE_GRADIENTS,
  STATUS_COLORS,
  TRAINING_ZONE_COLORS,
  UI_COLORS,
  WEATHER_ICON_COLORS,
  WEATHER_SCORE_COLORS,
  ZONE_COLORS,
} from '@/utils/colors';
import { DEFAULT_SCORE_SCALES, getScoreColor } from '@/utils/scoreColor';
import { WEIGHT_TREND_COLORS } from '@/utils/statusColors';

describe('colors utilities', () => {

  it('re-exports theme token groups for charts, statuses, and weather', () => {
    expect(STATUS_COLORS.success).toBe(theme.tokens.status.success);
    expect(CHART_COLORS.tickText).toBe(theme.tokens.chart.tick);
    expect(WEATHER_SCORE_COLORS.excellent).toBe(theme.tokens.weather.score.excellent);
    expect(WEATHER_ICON_COLORS.sunny).toBe(theme.tokens.weather.icon.sunny);
  });

  it('centralizes ai, health, training, and neutral palette colors', () => {
    expect(HEALTH_COLORS.restingHeartRate).toBe(STATUS_COLORS.error);
    expect(TRAINING_ZONE_COLORS).toBe(ZONE_COLORS);
    expect(UI_COLORS.backgroundDefault).toBe(theme.palette.background.default);
    expect(COMMON_COLORS.white).toBe('#fff');
    expect(PROFILE_GRADIENTS.hero).toContain(UI_COLORS.backgroundDefault);
  });

  it('shares load and trend colors across helper modules', () => {
    expect(WEIGHT_TREND_COLORS.down).toBe(STATUS_COLORS.success);
    expect(WEIGHT_TREND_COLORS.up).toBe(STATUS_COLORS.error);
  });

  it('keeps score and readiness helpers aligned with shared color tokens', () => {
    expect(DEFAULT_SCORE_SCALES[0]!.color).toBe(WEATHER_SCORE_COLORS.excellent);
    expect(getScoreColor(80)).toBe(WEATHER_SCORE_COLORS.excellent);
  });
});
