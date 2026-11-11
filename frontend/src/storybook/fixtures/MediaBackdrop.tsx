import { Box } from '@mui/material';

import { getAppThemeTokens } from '@/theme/theme';

import { HERO_IMAGE } from './ui';

import type { ReactNode } from 'react';

/** Photo + hero scrim, for stories of parts made to sit over photography (glass, media actions). */
export default function MediaBackdrop({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={(theme) => {
        const tokens = getAppThemeTokens(theme);
        return {
          position: 'relative', overflow: 'hidden', p: 3, borderRadius: `${tokens.radius.card}px`,
          backgroundColor: tokens.media.backdrop,
          backgroundImage: `${tokens.heroScrim}, url(${HERO_IMAGE.src})`,
          backgroundSize: 'cover', backgroundPosition: 'center',
          display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center',
        };
      }}
    >
      {children}
    </Box>
  );
}
