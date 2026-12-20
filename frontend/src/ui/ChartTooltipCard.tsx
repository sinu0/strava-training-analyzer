import { Box, Typography } from '@mui/material';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface ChartTooltipRow {
  key: string;
  label: ReactNode;
  /** Figure on the right; a row without one is a quiet note line. */
  value?: ReactNode;
  /** Small secondary text after the value (a change, a unit). */
  note?: ReactNode;
}

export interface ChartTooltipCardProps {
  title?: ReactNode;
  rows: ChartTooltipRow[];
}

/** Raised surface for a custom chart tooltip (Recharts `content` or a hand-drawn SVG chart): title and label/value rows. */
export default function ChartTooltipCard({ title, rows }: ChartTooltipCardProps) {
  const tokens = useTokens();
  return (
    <Box sx={{
      bgcolor: tokens.surfaceElevated, border: `1px solid ${tokens.surfaceBorder}`, boxShadow: tokens.cardShadow,
      borderRadius: `${tokens.radius.control}px`, px: 1.5, py: 1, minWidth: 140,
    }}>
      {title ? <Typography variant="caption" component="p" sx={{ color: 'text.primary', mb: 0.5 }}>{title}</Typography> : null}
      {rows.map(row => (row.value == null ? (
        <Typography key={row.key} variant="caption" component="p" sx={{ color: 'text.secondary' }}>{row.label}</Typography>
      ) : (
        <Box key={row.key} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, py: 0.25 }}>
          <Box sx={{ minWidth: 0 }}>{row.label}</Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>{row.value}</Typography>
            {row.note != null ? <Typography variant="caption" sx={{ color: 'text.secondary', minWidth: 40, textAlign: 'right' }}>{row.note}</Typography> : null}
          </Box>
        </Box>
      )))}
    </Box>
  );
}
