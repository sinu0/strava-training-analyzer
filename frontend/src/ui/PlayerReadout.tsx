import { Box, Stack, Typography } from '@mui/material';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface PlayerReadoutProps {
  icon?: ReactNode;
  label: ReactNode;
  /** "278 W", "92 rpm". */
  value: ReactNode;
  /** primary — the controlled figure (power) in large accent; secondary — the others in white. */
  emphasis?: 'primary' | 'secondary';
  /** Target band next to the primary value ("Cel: 280 W ±5 %"). */
  target?: ReactNode;
}

/** A live figure of the workout player (sheet 2 "Odtwarzacz treningu"): icon + label over an italic number. */
export default function PlayerReadout({ icon, label, value, emphasis = 'secondary', target }: PlayerReadoutProps) {
  const tokens = useTokens();
  const primary = emphasis === 'primary';
  return (
    <Box sx={{ minWidth: 0 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        {icon ? <Box aria-hidden sx={{ display: 'flex', color: primary ? tokens.action.primary : 'text.primary', '& svg': { fontSize: tokens.icon.md } }}>{icon}</Box> : null}
        <Typography variant="body1">{label}</Typography>
      </Stack>
      <Stack direction="row" spacing={2.5} sx={{ alignItems: 'center', mt: primary ? 0 : 0.5 }}>
        <Typography variant="hero" component="p" sx={{
          whiteSpace: 'nowrap', fontSize: primary ? '4rem' : '2rem', color: primary ? tokens.action.primary : 'text.primary',
        }}>
          {value}
        </Typography>
        {target}
      </Stack>
    </Box>
  );
}
