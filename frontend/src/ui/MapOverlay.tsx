import { Box, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';

import { getAppThemeTokens } from '@/theme/theme';

import type { ReactNode } from 'react';

export interface MapOverlayProps {
  children: ReactNode;
  placement: 'top-right' | 'bottom-left';
  /** panel — frosted box with an accent edge (map statistics, legends); pill — small raised badge ("GPS route"). */
  shape?: 'panel' | 'pill';
  title?: ReactNode;
  minWidth?: number;
  'data-testid'?: string;
}

const PLACEMENT = {
  'top-right': { top: 12, right: 12 },
  'bottom-left': { bottom: 12, left: 12 },
} as const;

/** Box floating over a map corner, above the Leaflet panes and controls. */
export default function MapOverlay({ children, placement, shape = 'panel', title, minWidth, 'data-testid': testId }: MapOverlayProps) {
  const theme = useTheme();
  const tokens = getAppThemeTokens(theme);
  const look = shape === 'pill'
    ? {
      display: 'flex', alignItems: 'center', gap: 0.65, px: 1, py: 0.55, borderRadius: `${tokens.radius.pill}px`,
      bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', boxShadow: tokens.cardShadow,
    }
    : {
      p: 1.5, borderRadius: `${tokens.radius.inset}px`, backdropFilter: 'blur(8px)',
      bgcolor: alpha(theme.palette.background.default, 0.88),
      border: `1px solid ${alpha(tokens.action.primary, 0.3)}`,
    };
  return (
    <Box data-testid={testId} sx={{ position: 'absolute', zIndex: 1000, minWidth, ...PLACEMENT[placement], ...look }}>
      {title ? <Typography variant="subtitle2" component="p" sx={{ mb: 1 }}>{title}</Typography> : null}
      {children}
    </Box>
  );
}
