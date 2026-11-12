import { Box, Typography } from '@mui/material';

import Panel from './Panel';
import { toneSwatch, useTokens, type Tone } from './tokens';

import type { ReactNode } from 'react';

export interface KeyNumber {
  key: string;
  label: ReactNode;
  value: ReactNode;
  /** `primary` marks the figure the screen is about (the accent "150 W"). */
  tone?: Tone;
}

export interface KeyNumbersBandProps {
  items: KeyNumber[];
  ariaLabel: string;
}

/** The ride's key figures in one accent-framed band (sheet 2 "Pasmo kluczowych liczb"), split by hairlines. */
export default function KeyNumbersBand({ items, ariaLabel }: KeyNumbersBandProps) {
  const tokens = useTokens();
  return (
    <Panel variant="band" sx={{ py: 1.5, px: 0 }}>
      <Box component="dl" aria-label={ariaLabel} sx={{
        m: 0, display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: `repeat(${items.length}, 1fr)` }, rowGap: 1.5,
      }}>
        {items.map((item, index) => (
          <Box key={item.key} sx={{ px: 3.25, minWidth: 0, borderLeft: { xs: index % 2 ? `1px solid ${tokens.panel.divider}` : 0, sm: index ? `1px solid ${tokens.surfaceStrongBorder}` : 0 } }}>
            <Typography component="dt" variant="body2">{item.label}</Typography>
            <Typography component="dd" variant="h3" sx={(theme) => ({
              m: 0, mt: 0.25, whiteSpace: 'nowrap',
              color: item.tone && item.tone !== 'neutral' ? toneSwatch(theme, item.tone).ink : 'text.primary',
            })}>
              {item.value}
            </Typography>
          </Box>
        ))}
      </Box>
    </Panel>
  );
}
