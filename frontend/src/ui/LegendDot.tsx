import { Box, Stack, Typography } from '@mui/material';

import type { ReactNode } from 'react';

export interface LegendDotProps {
  /** Series colour from `tokens.chart.*`. */
  color: string;
  label: ReactNode;
  /** caption — quiet chart legend (default); body — primary text, e.g. a row in a chart tooltip. */
  size?: 'caption' | 'body';
}

/** "● Label": a chart series key without a figure (use `LegendStat` when the entry doubles as a value). */
export default function LegendDot({ color, label, size = 'caption' }: LegendDotProps) {
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0 }}>
      <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
      {size === 'body'
        ? <Typography variant="body2">{label}</Typography>
        : <Typography variant="caption" sx={{ color: 'text.secondary' }}>{label}</Typography>}
    </Stack>
  );
}
