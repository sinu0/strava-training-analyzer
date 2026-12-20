import { Box, Stack, Typography } from '@mui/material';

import { getAppThemeTokens } from '@/theme/theme';

import type { ReactNode } from 'react';

export interface MediaCaptionProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Figures under the title, e.g. `GlassStat`s. */
  children?: ReactNode;
  /** Button on the right (below on phones). */
  action?: ReactNode;
}

/** Caption band pinned to the bottom of a full-screen photo: strong dark fade, white title, muted subtitle, figures and an action. */
export default function MediaCaption({ title, subtitle, children, action }: MediaCaptionProps) {
  return (
    <Box sx={(theme) => ({ position: 'absolute', inset: 'auto 0 0 0', px: { xs: 2, md: 3 }, py: 2, background: getAppThemeTokens(theme).media.fadeBottomStrong })}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'flex-end' } }}>
        <Box sx={(theme) => ({ color: getAppThemeTokens(theme).media.ink })}>
          <Typography variant="h4" component="p" sx={{ color: 'inherit' }}>{title}</Typography>
          {subtitle ? <Typography variant="body2" sx={(theme) => ({ color: getAppThemeTokens(theme).media.inkMuted, mt: 0.5 })}>{subtitle}</Typography> : null}
          {children ? <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap', mt: 1.5 }}>{children}</Stack> : null}
        </Box>
        {action}
      </Stack>
    </Box>
  );
}
