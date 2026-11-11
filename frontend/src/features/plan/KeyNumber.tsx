import { Box, Typography } from '@mui/material';

import { useTokens } from '@/ui';

import type { ReactNode } from 'react';

export interface KeyNumberProps {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  hint?: ReactNode;
}

/** Label over a large tabular number (+ unit, hint) — the "key numbers" row under a screen headline. */
export default function KeyNumber({ label, value, unit, hint }: KeyNumberProps) {
  const tokens = useTokens();
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{label}</Typography>
      <Typography component="p" variant="h4" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: tokens.type.weight.display, mt: 0.25 }}>
        {value}
        {unit ? <Typography component="span" variant="body1" sx={{ ml: 0.75, color: 'text.secondary' }}>{unit}</Typography> : null}
      </Typography>
      {hint ? <Typography variant="caption" sx={{ color: 'text.secondary' }}>{hint}</Typography> : null}
    </Box>
  );
}
