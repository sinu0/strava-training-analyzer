import { describe, expect, it } from 'vitest';

import theme from '@/theme/theme';
import {
  CHART_COLORS,
  STATUS_COLORS,
  TRAINING_ZONE_COLORS,
  WEATHER_ICON_COLORS,
  WEATHER_SCORE_COLORS,
} from '@/utils/colors';

describe('colors utilities', () => {
  it('re-exports theme token groups for charts, statuses, and weather', () => {
    expect(STATUS_COLORS.success).toBe(theme.tokens.status.success);
    expect(CHART_COLORS.tickText).toBe(theme.tokens.chart.tick);
    expect(WEATHER_SCORE_COLORS.excellent).toBe(theme.tokens.weather.score.excellent);
    expect(WEATHER_ICON_COLORS.sunny).toBe(theme.tokens.weather.icon.sunny);
    expect(TRAINING_ZONE_COLORS).toEqual(theme.tokens.chart.zone);
  });
});
