import { getAppThemeTokens } from '@/theme/theme';
import { CHART_COLORS } from '@/utils/colors';

import type { Theme } from '@mui/material/styles';

export const CHART_ACTIVE_DOT = {
  r: 5,
  strokeWidth: 2,
  fill: CHART_COLORS.tooltip,
} as const;

export const CHART_BAR_RADIUS: [number, number, number, number] = [8, 8, 2, 2];

/**
 * Recharts does not inherit MUI palette values. This adapter keeps every chart
 * in sync with the active application theme: quiet dotted horizontal grid,
 * compact labels and a raised tooltip surface.
 */
export function getChartVisuals(theme: Theme) {
  // Isolated component tests and embedders can provide MUI's base theme without
  // the application augmentation. Keep charts readable in that case as well.
  const appTokens = getAppThemeTokens(theme);
  const chart = appTokens.chart;
  const surfaceBorder = appTokens.surfaceBorder;
  const surfaceElevated = appTokens.surfaceElevated;
  const hoverOverlay = appTokens.hoverOverlay;
  const cardShadow = appTokens.cardShadow;

  return {
    grid: {
      stroke: chart.grid,
      strokeDasharray: '2 5',
      vertical: false,
    },
    axis: {
      axisLine: false,
      tickLine: false,
      tick: {
        fill: chart.tick,
        fontSize: 11,
        fontWeight: 600,
      },
    },
    tooltip: {
      contentStyle: {
        backgroundColor: surfaceElevated,
        border: `1px solid ${surfaceBorder}`,
        borderRadius: 16,
        padding: '11px 13px',
        boxShadow: cardShadow,
      },
      labelStyle: {
        color: chart.tooltipText,
        fontSize: '0.78rem',
        fontWeight: 800,
        marginBottom: 4,
      },
      itemStyle: {
        color: chart.tooltipText,
        fontSize: '0.78rem',
        fontWeight: 600,
        padding: '2px 0',
      },
      cursor: { fill: hoverOverlay },
    },
    legend: {
      wrapperStyle: {
        color: chart.tick,
        fontSize: '0.76rem',
        fontWeight: 700,
        paddingTop: 8,
      },
      iconType: 'circle' as const,
    },
    barRadius: CHART_BAR_RADIUS,
  } as const;
}
