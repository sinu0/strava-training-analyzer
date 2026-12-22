import { Box, Stack, Typography } from '@mui/material';

import Panel from './Panel';
import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface HeroCalloutProps {
  /** "Rekomendacja dnia". */
  eyebrow: ReactNode;
  title: ReactNode;
  /** Beside the title, e.g. the status pill of a planned session. */
  badge?: ReactNode;
  body?: ReactNode;
  /** Figures under the body (duration, load, intensity) — usually `Metric`s. */
  facts?: ReactNode;
  /** A profile (`PowerProfileThumb`) between the facts and the actions. */
  visual?: ReactNode;
  actions?: ReactNode;
  /** framed — the lead panel with the accent glow (today-full); open — straight on the backdrop (today-mix). */
  framed?: boolean;
  headingComponent?: 'h2' | 'h3';
}

/** The day's headline decision: accent eyebrow, italic title, a short reason, optional figures and actions. */
export default function HeroCallout({ eyebrow, title, badge, body, facts, visual, actions, framed = false, headingComponent = 'h2' }: HeroCalloutProps) {
  const tokens = useTokens();
  const heading = <Typography variant="display" component={headingComponent} sx={{ fontSize: { xs: '2rem', md: '2.25rem' } }}>{title}</Typography>;
  const content = (
    <Stack spacing={1.25} sx={{ minWidth: 0 }}>
      <Typography variant="eyebrow" sx={{ color: tokens.action.primaryInk }}>{eyebrow}</Typography>
      {badge ? <Stack direction="row" useFlexGap sx={{ gap: 2, rowGap: 1, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>{heading}{badge}</Stack> : heading}
      {body ? <Typography variant="body1" sx={{ maxWidth: 440 }}>{body}</Typography> : null}
      {facts ? <Box sx={{ pt: 1 }}>{facts}</Box> : null}
      {visual ? <Box sx={{ pt: 1 }}>{visual}</Box> : null}
      {actions ? <Stack direction="row" spacing={1.5} useFlexGap sx={{ pt: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>{actions}</Stack> : null}
    </Stack>
  );
  return framed ? <Panel variant="hero" sx={{ p: 3.5 }}>{content}</Panel> : content;
}
