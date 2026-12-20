import { Box, type SxProps, type Theme } from '@mui/material';

import { useTokens } from './tokens';

import type { HTMLAttributes, ReactNode, Ref } from 'react';

export interface MapFrameProps extends Omit<HTMLAttributes<HTMLDivElement>, 'style' | 'color'> {
  children?: ReactNode;
  /** none — the map paints itself; page — the page background while tiles load; canvas — the drawn-map canvas with its glow (SVG previews). */
  surface?: 'none' | 'page' | 'canvas';
  /** Rounds the corners of the Leaflet container inside. */
  rounded?: boolean;
  /** A standalone map: panel radius and hairline border around it, clipping the tiles. */
  framed?: boolean;
  ref?: Ref<HTMLDivElement>;
  /** Layout only (height, grid placement, overflow); the look comes from `surface` and `rounded`. */
  sx?: SxProps<Theme>;
  'data-testid'?: string;
}

/** Box a map renders into (Leaflet or a drawn SVG route): fills its height, owns the map's background and corner radius. */
export default function MapFrame({ children, surface = 'none', rounded = false, framed = false, ref, sx, ...rest }: MapFrameProps) {
  const tokens = useTokens();
  const background = {
    none: {},
    page: { bgcolor: 'background.default' },
    canvas: { bgcolor: tokens.map.canvas, backgroundImage: tokens.map.canvasGlow },
  }[surface];
  return (
    <Box ref={ref} {...rest} sx={[
      { '.leaflet-container': { height: '100%', borderRadius: rounded ? `${tokens.radius.inset}px` : 0 }, ...background },
      framed ? { position: 'relative', overflow: 'hidden', minWidth: 0, borderRadius: `${tokens.radius.panel}px`, border: `1px solid ${tokens.surfaceBorder}` } : {},
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}>
      {children}
    </Box>
  );
}
