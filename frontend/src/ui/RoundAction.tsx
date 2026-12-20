import ArrowOutwardIcon from '@mui/icons-material/ArrowOutward';
import { IconButton, type IconButtonProps } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { getAppThemeTokens } from '@/theme/theme';

import type { ReactNode } from 'react';

export interface RoundActionProps extends Omit<IconButtonProps, 'children' | 'size'> {
  'aria-label': string;
  icon?: ReactNode;
  /** media — white disc over photography; accent — primary disc; bubble — quiet icon bubble;
   *  outline — bordered icon action next to buttons (sheet "Ikonowy", use `size="md"`);
   *  accentOutline — the engaged control (player pause, avatar ring): accent frame and tint;
   *  overlay — quiet dark disc with white ink over photos and story slides (close, previous, next). */
  variant?: 'media' | 'accent' | 'bubble' | 'outline' | 'accentOutline' | 'overlay';
  /** Outline variants default to a rounded square, the rest to a disc. */
  shape?: 'circle' | 'square';
  /** sm — compact control over media; xxl — the trainer cockpit's pause, read and hit from the saddle. */
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
}

/** Circular call-to-action (the "↗" disc of hero cards, the play button of the player). */
export default function RoundAction({ icon, variant = 'media', size = 'lg', shape, sx, ...props }: RoundActionProps) {
  return (
    <IconButton
      {...props}
      sx={[
        (theme) => {
          const tokens = getAppThemeTokens(theme);
          const palette = {
            media: { bg: tokens.media.actionBg, ink: tokens.media.actionInk, shadow: tokens.media.actionShadow },
            accent: { bg: theme.palette.primary.main, ink: theme.palette.primary.contrastText, shadow: tokens.cardShadowHover },
            bubble: { bg: tokens.iconBubble, ink: theme.palette.text.primary, shadow: 'none' },
            outline: { bg: tokens.surfaceSubtle, ink: theme.palette.text.primary, shadow: 'none' },
            accentOutline: { bg: alpha(tokens.action.primary, 0.14), ink: tokens.action.primary, shadow: `0 0 14px ${alpha(tokens.action.primary, 0.22)}` },
            overlay: { bg: tokens.media.control, ink: tokens.media.ink, shadow: 'none' },
          }[variant];
          // sheet "Ikonowy": a bordered rounded square beside the buttons (42×38), the player's controls 46 px squares
          const square = (shape ?? (variant === 'outline' || variant === 'accentOutline' ? 'square' : 'circle')) === 'square';
          const dimension = { sm: tokens.control.sm, md: tokens.control.md, lg: square ? 46 : 56, xl: 72, xxl: 92 }[size];
          return {
            width: square && size === 'md' ? dimension + 4 : dimension,
            height: dimension,
            borderRadius: square ? `${tokens.radius.control}px` : '50%',
            flexShrink: 0,
            bgcolor: palette.bg,
            color: palette.ink,
            boxShadow: palette.shadow,
            ...(variant === 'outline' && { border: `1px solid ${tokens.surfaceStrongBorder}` }),
            ...(variant === 'accentOutline' && { border: `1px solid ${tokens.action.primary}` }),
            transition: tokens.transition,
            '& .MuiSvgIcon-root': { fontSize: size === 'xxl' ? tokens.icon.xl + 18 : size === 'xl' ? tokens.icon.xl + 8 : size === 'sm' ? tokens.icon.sm : square ? tokens.icon.md + 2 : tokens.icon.lg },
            '&:hover': variant === 'overlay'
              ? { bgcolor: tokens.media.controlHover }
              : { bgcolor: palette.bg, transform: 'translateY(-2px)', filter: 'brightness(0.96)' },
            ...(variant === 'overlay' && { '&.Mui-disabled': { bgcolor: tokens.media.controlDisabled, color: tokens.media.inkDisabled } }),
            '&:focus-visible': { boxShadow: tokens.focusRing },
          };
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {icon ?? <ArrowOutwardIcon />}
    </IconButton>
  );
}
