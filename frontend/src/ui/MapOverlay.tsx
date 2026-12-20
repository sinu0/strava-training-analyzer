import { Box, type SxProps, type Theme } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { getAppThemeTokens } from '@/theme/theme';

import type { ReactNode } from 'react';

export interface MapOverlayProps {
  /** pill — a one-line badge (layer name); card — a floating panel (route suggestions). */
  shape?: 'pill' | 'card';
  children: ReactNode;
  /** Layout only: where it floats (`position: absolute` plus offsets) and its width. */
  sx?: SxProps<Theme>;
}

/** Frosted surface floating over an interactive map, above the Leaflet panes. */
export default function MapOverlay({ shape = 'card', children, sx }: MapOverlayProps) {
  const pill = shape === 'pill';
  return (
    <Box
      sx={[
        (theme) => {
          const tokens = getAppThemeTokens(theme);
          return {
            zIndex: 1000,
            px: 1.25, py: pill ? 0.75 : 1.25,
            borderRadius: pill ? `${tokens.radius.pill}px` : `${tokens.radius.inset}px`,
            bgcolor: alpha(theme.palette.background.paper, pill ? 0.88 : 0.92),
            border: `1px solid ${alpha(tokens.map.endpoint, pill ? 0.12 : 0.14)}`,
            backdropFilter: pill ? 'blur(10px)' : 'blur(12px)',
            boxShadow: pill ? 'none' : `0 20px 40px ${alpha(tokens.map.pathShadow, 0.35)}`,
          };
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
}
