import { Box, Stack, Typography } from '@mui/material';

import { getAppThemeTokens } from '@/theme/theme';

import IconBubble from './IconBubble';

import type { ReactNode } from 'react';

export interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: string;
  /** Status pills shown next to the title block (e.g. data freshness). */
  meta?: ReactNode;
  actions?: ReactNode;
  /** Icon in a large bubble left of the title (ride detail: the sport). */
  icon?: ReactNode;
  /** scenic — over a `Backdrop` (Today): white spaced eyebrow, large italic title and lead, an accent rule under it;
   *  ruled — the same anatomy at the screen-title size with a plain lead (Plan screens). */
  variant?: 'default' | 'scenic' | 'ruled';
  /** Heading level of the title: h1 for the screen, h2 for the lead block of a tab (Analysis → Form). */
  headingComponent?: 'h1' | 'h2';
}

/** Page title block: eyebrow, display-italic h1, description, optional status pills (`meta`) and actions. */
export default function PageHeader({ title, description, eyebrow, meta, actions, icon, variant = 'default', headingComponent = 'h1' }: PageHeaderProps) {
  if (variant !== 'default') {
    const scenic = variant === 'scenic';
    return (
      <Box sx={{ minWidth: 0, position: 'relative' }}>
        {eyebrow ? <Typography variant="eyebrow" component="p">{eyebrow}</Typography> : null}
        <Typography component={headingComponent} variant="display" sx={{ fontSize: scenic ? { xs: '3rem', md: '4.5rem' } : undefined, mt: 0.5 }}>{title}</Typography>
        {description ? <Typography variant="body1" sx={scenic ? { fontStyle: 'italic', mt: 1.5, maxWidth: 300 } : { mt: 1, maxWidth: 520 }}>{description}</Typography> : null}
        <Box aria-hidden sx={(theme) => ({ width: 58, height: 4, borderRadius: '2px', mt: scenic ? 3 : 2.25, bgcolor: getAppThemeTokens(theme).action.primary })} />
        {meta || actions ? <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap' }}>{meta}{actions}</Stack> : null}
      </Box>
    );
  }
  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      spacing={2}
      useFlexGap
      // wide actions go under the title instead of squeezing the description into a column
      sx={{ flexWrap: { md: 'wrap' }, alignItems: { md: 'flex-end' }, justifyContent: 'space-between', mb: { xs: 3, md: 4 } }}
    >
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minWidth: 0, flex: { md: '1 1 380px' } }}>
        {icon ? <IconBubble size="lg" tone="primary">{icon}</IconBubble> : null}
        <Box sx={{ minWidth: 0 }}>
          {eyebrow ? <Typography variant="overline" sx={(theme) => ({ color: getAppThemeTokens(theme).action.primaryInk, display: 'block' })}>{eyebrow}</Typography> : null}
          <Typography component={headingComponent} variant="h3" sx={(theme) => getAppThemeTokens(theme).type.display}>{title}</Typography>
          {description ? <Typography variant="body1" sx={{ color: 'text.secondary', mt: 0.75, maxWidth: 760 }}>{description}</Typography> : null}
        </Box>
      </Stack>
      {meta || actions ? (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', flexShrink: 0 }}>
          {meta}
          {actions}
        </Stack>
      ) : null}
    </Stack>
  );
}
