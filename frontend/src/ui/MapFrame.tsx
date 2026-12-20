import { Box, type SxProps, type Theme } from '@mui/material';

import { getAppThemeTokens } from '@/theme/theme';

import type { ReactNode } from 'react';

export interface MapFrameProps {
  /** The Leaflet map (sized 100 % × 100 %) and any overlays positioned over it. */
  children: ReactNode;
  /** Layout only (height, margins, grid placement). */
  sx?: SxProps<Theme>;
}

/** Rounded hairline frame that clips an interactive map; overlays inside position against it. */
export default function MapFrame({ children, sx }: MapFrameProps) {
  return (
    <Box
      sx={[
        (theme) => {
          const tokens = getAppThemeTokens(theme);
          return { position: 'relative', overflow: 'hidden', minWidth: 0, borderRadius: `${tokens.radius.panel}px`, border: `1px solid ${tokens.surfaceBorder}` };
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
}
