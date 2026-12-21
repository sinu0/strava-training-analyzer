import { Box, ButtonBase, Typography, type SxProps, type Theme } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { visuallyHidden } from '@mui/utils';

import { getAppThemeTokens } from '@/theme/theme';

import { toneColor, type Tone } from './tokens';

import type { ReactNode } from 'react';

const glass = (theme: Theme) => ({ bgcolor: alpha(theme.palette.background.default, 0.72), backdropFilter: 'blur(6px)' });

export interface HudOverlayProps {
  children: ReactNode;
  'aria-label': string;
  onPointerDown?(): void;
  /** Layout only (position, size, padding, corners); the translucent look is fixed. */
  sx?: SxProps<Theme>;
}

/** Translucent surface over a video or page: the picture stays visible behind the ride numbers. */
export default function HudOverlay({ children, 'aria-label': ariaLabel, onPointerDown, sx }: HudOverlayProps) {
  return (
    <Box component="section" aria-label={ariaLabel} onPointerDown={onPointerDown}
      sx={[(theme) => ({ position: 'absolute', zIndex: 2, ...glass(theme) }), ...(Array.isArray(sx) ? sx : [sx])]}>
      {children}
    </Box>
  );
}

export interface HudStripProps {
  power: string;
  powerTone?: Tone;
  /** "cel 273 W · w celu"; leave out without a target. */
  target?: string | null;
  targetTone?: Tone;
  heartRate: string;
  countdown: string;
  'aria-label': string;
  onClick(): void;
  /** Layout only (position, width). */
  sx?: SxProps<Theme>;
}

/** The folded overlay: one translucent pill with power, target, heart rate and the step countdown; a tap opens the overlay. */
export function HudStrip({ power, powerTone, target, targetTone, heartRate, countdown, 'aria-label': ariaLabel, onClick, sx }: HudStripProps) {
  const theme = useTheme();
  const tokens = getAppThemeTokens(theme);
  return (
    <ButtonBase onClick={onClick} sx={[{
      position: 'absolute', zIndex: 2, ...glass(theme), borderRadius: `${tokens.radius.pill}px`, px: 2, py: 0.75,
      display: 'flex', gap: 2, justifyContent: 'space-between', alignItems: 'baseline',
    }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Typography variant="h4" component="span" sx={{ color: toneColor(theme, powerTone ?? 'neutral'), flexShrink: 0 }}>
        {power}<Typography component="span" variant="body2" color="text.secondary"> W</Typography>
      </Typography>
      {target ? <Typography variant="body2" component="span" noWrap sx={{ minWidth: 0, color: toneColor(theme, targetTone ?? 'neutral') }}>{target}</Typography> : null}
      <Typography variant="h5" component="span" sx={{ color: toneColor(theme, 'error'), flexShrink: 0 }}>♥ {heartRate}</Typography>
      <Typography variant="h5" component="span" sx={{ flexShrink: 0 }}>{countdown}</Typography>
      <Box component="span" sx={visuallyHidden}>{ariaLabel}</Box>
    </ButtonBase>
  );
}
