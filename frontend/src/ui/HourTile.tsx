import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface HourTileProps {
  hour: string;
  icon: ReactNode;
  value: ReactNode;
  /** The recommended slot: accent frame. */
  selected?: boolean;
  /** "10:00, słonecznie, 12°". */
  ariaLabel: string;
  /** Riding score 0–100 as a small vertical bar under the value (weather studio). */
  score?: number;
  /** Small line at the bottom, e.g. the wind ("9 km/h"). */
  caption?: ReactNode;
}

/** One hour of a forecast strip (today-full "Pogoda treningowa"): time, weather icon, temperature; optional score bar and caption. */
export default function HourTile({ hour, icon, value, selected = false, ariaLabel, score, caption }: HourTileProps) {
  const tokens = useTokens();
  const accent = tokens.action.primary;
  return (
    <Box role="img" aria-label={ariaLabel} sx={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.75, py: 1.25, px: 1, minWidth: 64,
      borderRadius: `${tokens.radius.inset}px`, border: `1px solid ${selected ? accent : 'transparent'}`,
      bgcolor: selected ? alpha(accent, 0.08) : 'transparent', boxShadow: selected ? `0 0 14px ${alpha(accent, 0.25)}` : 'none',
    }}>
      <Typography variant="body2">{hour}</Typography>
      <Box aria-hidden sx={{ display: 'flex', color: selected ? tokens.tone.warning.fill : 'text.primary', '& svg': { fontSize: tokens.icon.lg } }}>{icon}</Box>
      <Typography variant="body1" sx={{ fontWeight: tokens.type.weight.label }}>{value}</Typography>
      {score != null ? (
        <Box aria-hidden sx={{ height: 36, width: 6, display: 'flex', alignItems: 'flex-end', borderRadius: 3, bgcolor: tokens.trackBg }}>
          <Box sx={{ width: '100%', height: `${Math.max(8, Math.min(100, score))}%`, borderRadius: 3, bgcolor: selected ? accent : alpha(accent, 0.35) }} />
        </Box>
      ) : null}
      {caption ? <Typography variant="caption" sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>{caption}</Typography> : null}
    </Box>
  );
}
