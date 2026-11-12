import { Box, Typography } from '@mui/material';

import { useTokens } from './tokens';

import type { PowerZone } from './PowerProfileThumb';

export interface ZoneShare {
  zone: PowerZone;
  /** 0–1 share of the ride's time. */
  fraction: number;
  /** Formatted time in the zone ("17:28"). */
  time: string;
}

export interface ZoneBarsProps {
  zones: ZoneShare[];
  ariaLabel: string;
  /** Formats the share; defaults to a whole percent with a thin space. */
  formatShare?: (fraction: number) => string;
}

/** Time in power zones (sheet 2 "Strefy mocy"): zone, share, a bar of that share of the whole ride, time. */
export default function ZoneBars({ zones, ariaLabel, formatShare = (f) => `${Math.round(f * 100)} %` }: ZoneBarsProps) {
  const tokens = useTokens();
  return (
    <Box component="ul" aria-label={ariaLabel} sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.25 }}>
      {zones.map((z) => (
        <Box component="li" key={z.zone} sx={{ display: 'grid', gridTemplateColumns: '40px 52px 1fr 52px', alignItems: 'center', columnGap: 1.5, minHeight: 24 }}>
          <Typography variant="body1" sx={{ fontWeight: tokens.type.weight.display }}>{z.zone}</Typography>
          <Typography variant="body2" sx={{ fontWeight: tokens.type.weight.label, textAlign: 'right' }}>{formatShare(z.fraction)}</Typography>
          <Box aria-hidden sx={{ height: 14, borderRadius: '4px', bgcolor: tokens.surfaceSubtle, overflow: 'hidden' }}>
            <Box sx={{ width: `${Math.min(1, z.fraction) * 100}%`, height: '100%', borderRadius: '4px', bgcolor: tokens.chart.zone[z.zone] }} />
          </Box>
          <Typography variant="body2" sx={{ fontWeight: tokens.type.weight.label, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{z.time}</Typography>
        </Box>
      ))}
    </Box>
  );
}
