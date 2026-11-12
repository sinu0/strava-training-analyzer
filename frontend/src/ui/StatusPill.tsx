import { Box } from '@mui/material';
import { alpha, darken, getContrastRatio, lighten } from '@mui/material/styles';

import { getAppThemeTokens } from '@/theme/theme';

import { toneSwatch, type Tone } from './tokens';

import type { ReactNode } from 'react';

export interface StatusPillProps {
  label: ReactNode;
  tone?: Tone;
  /** Explicit colour for data categories (zones, benefits); wins over `tone`. */
  color?: string;
  /** soft — tinted chip with a coloured outline (default, statuses); solid — filled (selected filter, "● 87%");
   *  outline — coloured border, no fill (tags); glass — over photography. */
  variant?: 'soft' | 'solid' | 'outline' | 'glass';
  dot?: boolean;
  icon?: ReactNode;
  size?: 'sm' | 'md';
  /** Uppercase eyebrow styling for labels like "REKOMENDACJA DNIA". */
  eyebrow?: boolean;
  title?: string;
}

/** Rounded chip (sheet 1 "Chipy (tagi i statusy)"): filters, tags and statuses. Use instead of ad-hoc Chips. */
export default function StatusPill({
  label, tone = 'neutral', color: customColor, variant = 'soft', dot = false, icon, size = 'md', eyebrow = false, title,
}: StatusPillProps) {
  return (
    <Box
      component="span"
      title={title}
      sx={(theme) => {
        const tokens = getAppThemeTokens(theme);
        const light = tokens.mode === 'light';
        const neutral = tone === 'neutral' && !customColor;
        const swatch = customColor ? { fill: customColor, ink: light ? darken(customColor, 0.28) : customColor } : toneSwatch(theme, tone);
        // tags in the accent read in the light accent, as on the sheet ("Tempo", "Sweet Spot")
        const tagInk = tone === 'primary' && !customColor && !light ? tokens.action.primarySoft : swatch.ink;
        // light mode fills with the AA ink (the light fills are too pale for text); text takes the stronger of white / near-black
        const solidBg = light && !customColor ? swatch.ink : swatch.fill;
        const strongerInk = [tokens.media.ink, tokens.media.actionInk].sort((a, b) => getContrastRatio(b, solidBg) - getContrastRatio(a, solidBg))[0];
        const solid = neutral
          ? { bg: theme.palette.text.primary, ink: theme.palette.background.paper }
          : tone === 'primary' && !customColor
            ? { bg: tokens.gradients.action, ink: tokens.action.primaryContrast }
            : { bg: solidBg, ink: strongerInk };
        return {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.75,
          maxWidth: '100%',
          minHeight: size === 'sm' ? 22 : 28,
          px: size === 'sm' ? 1 : 1.75,
          borderRadius: `${tokens.radius.pill}px`,
          fontSize: size === 'sm' ? '0.72rem' : '0.8125rem',
          fontWeight: tokens.type.weight.label,
          letterSpacing: eyebrow ? tokens.type.tracking.eyebrow : 0,
          textTransform: eyebrow ? 'uppercase' : 'none',
          lineHeight: 1.2,
          whiteSpace: 'nowrap',
          border: '1px solid',
          ...(variant === 'solid' && { background: solid.bg, color: solid.ink, borderColor: 'transparent' }),
          // status chips on the sheet read in a pastel of the ink over a tint of the fill
          ...(variant === 'soft' && {
            bgcolor: neutral ? tokens.surfaceMuted : alpha(swatch.fill, light ? 0.1 : 0.16),
            color: neutral ? swatch.ink : light ? darken(swatch.ink, 0.28) : lighten(swatch.ink, 0.4),
            borderColor: neutral ? tokens.surfaceStrongBorder : alpha(swatch.fill, 0.62),
            '& .ui-pill-dot, & svg': { color: neutral ? alpha(swatch.fill, 0.7) : swatch.ink },
          }),
          ...(variant === 'outline' && {
            bgcolor: tokens.surfaceSubtle,
            color: neutral ? swatch.ink : tagInk,
            borderColor: neutral ? tokens.surfaceStrongBorder : alpha(tone === 'primary' && !customColor ? tokens.action.primarySoft : swatch.fill, 0.6),
          }),
          ...(variant === 'glass' && {
            bgcolor: tokens.glass.bg, color: tokens.media.ink, borderColor: tokens.glass.border, backdropFilter: tokens.glass.blur,
          }),
          '& svg': { fontSize: size === 'sm' ? 14 : 16 },
          '& .ui-pill-dot': { width: 8, height: 8, borderRadius: '50%', bgcolor: 'currentColor', flexShrink: 0 },
        };
      }}
    >
      {dot ? <span className="ui-pill-dot" aria-hidden /> : null}
      {icon}
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</Box>
    </Box>
  );
}
