import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { getAppThemeTokens } from '@/theme/theme';

import type { ComponentPropsWithoutRef } from 'react';

export interface PhotoTileProps extends Omit<ComponentPropsWithoutRef<'button'>, 'children' | 'type'> {
  src: string;
  /** One line over a dark fade at the bottom; it names the photo, so the image itself is decorative. */
  caption: string;
  'aria-label': string;
}

/** Square photo thumbnail that opens a lightbox: hairline frame, caption over a bottom fade, lifts on hover. */
export default function PhotoTile({ src, caption, ...props }: PhotoTileProps) {
  return (
    <Box
      component="button"
      type="button"
      {...props}
      sx={(theme) => {
        const tokens = getAppThemeTokens(theme);
        return {
          position: 'relative', width: '100%', aspectRatio: '1 / 1', p: 0, overflow: 'hidden', cursor: 'pointer', appearance: 'none',
          border: `1px solid ${tokens.media.hairline}`, borderRadius: `${tokens.radius.inset}px`, bgcolor: tokens.media.thumbnailBg,
          transition: 'transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease',
          '&:hover': { transform: 'translateY(-2px)', borderColor: alpha(theme.palette.primary.main, 0.55), boxShadow: tokens.cardShadowHover },
          '&:focus-visible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
        };
      }}
    >
      <Box component="img" src={src} alt="" loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', pointerEvents: 'none' }} />
      <Box sx={(theme) => ({ position: 'absolute', inset: 'auto 0 0 0', px: 1, py: 0.75, background: getAppThemeTokens(theme).media.fadeBottom, textAlign: 'left' })}>
        <Typography variant="subtitle2" noWrap sx={(theme) => ({ color: getAppThemeTokens(theme).media.ink })}>{caption}</Typography>
      </Box>
    </Box>
  );
}
