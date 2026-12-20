import { Box, LinearProgress, Stack, Typography } from '@mui/material';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface StepProgressProps {
  /** "Krok 2 z 4". */
  step: ReactNode;
  /** "Tempo – 20:00". */
  title: ReactNode;
  remainingLabel: ReactNode;
  remaining: ReactNode;
  /** 0–1 of the current step. */
  progress: number;
  /** Names the bar for screen readers. */
  ariaLabel: string;
}

/** The current workout step (sheet 2 player): step counter, italic step name, time left and an accent progress bar. */
export default function StepProgress({ step, title, remainingLabel, remaining, progress, ariaLabel }: StepProgressProps) {
  const tokens = useTokens();
  return (
    <Box sx={{ px: 2, pt: 1.25, pb: 1.75, background: tokens.panel.inset, border: `1px solid ${tokens.panel.insetBorder}`, borderRadius: `${tokens.radius.panel}px` }}>
      <Typography variant="body2">{step}</Typography>
      <Stack direction="row" sx={{ alignItems: 'baseline', justifyContent: 'space-between', gap: 2 }}>
        <Typography variant="h3" component="p" sx={{ ...tokens.type.display, fontSize: '1.625rem' }}>{title}</Typography>
        <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>
          {remainingLabel} <Box component="span" sx={{ ml: 0.75, fontSize: '1rem', fontWeight: tokens.type.weight.display }}>{remaining}</Box>
        </Typography>
      </Stack>
      <LinearProgress variant="determinate" value={Math.max(0, Math.min(1, progress)) * 100} aria-label={ariaLabel} sx={{
        mt: 1.25, height: 12, bgcolor: tokens.surfaceBorder,
        '& .MuiLinearProgress-bar': { background: `linear-gradient(90deg, ${tokens.gauge.from}, ${tokens.gauge.mid})` },
      }} />
    </Box>
  );
}
