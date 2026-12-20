import { Box } from '@mui/material';

import { getAppThemeTokens } from '@/theme/theme';

export interface DayDotProps {
  /** Radius in px; scale it to the day's training time (the four-week calendar uses 5–15). */
  radius: number;
  /** false — a rest day: a small hollow ring. */
  filled: boolean;
}

/** One day of a dot calendar: an accent disc sized by the training time, or a hollow ring for a rest day. */
export default function DayDot({ radius, filled }: DayDotProps) {
  return (
    <Box
      aria-hidden
      sx={(theme) => {
        const tokens = getAppThemeTokens(theme);
        return {
          width: radius * 2, height: radius * 2, borderRadius: '50%',
          bgcolor: filled ? tokens.chart.primary : 'transparent',
          border: filled ? 'none' : `1.5px solid ${tokens.surfaceStrongBorder}`,
          opacity: filled ? 1 : 0.8,
          transition: 'all 0.15s ease',
        };
      }}
    />
  );
}
