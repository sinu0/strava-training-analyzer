import { Box, Stack, Typography } from '@mui/material';

import { toneSwatch, useTokens, type Tone } from './tokens';

import type { ReactNode } from 'react';

export interface PlayerReadoutProps {
  icon?: ReactNode;
  label: ReactNode;
  /** "278 W", "92 rpm" — or just the number with `unit`. */
  value: ReactNode;
  /** primary — the controlled figure (power) in large accent; secondary — the others in white. */
  emphasis?: 'primary' | 'secondary';
  /** Target band next to the primary value ("Cel: 280 W ±5 %"). */
  target?: ReactNode;
  /** sheet — the sheet 2 player strip; hud — the trainer cockpit, sized on the shorter screen side to read from 1–2 m. */
  size?: 'sheet' | 'hud';
  /** Unit after the value, quieter ("rpm"). */
  unit?: ReactNode;
  /** Line under the value: averages, the target chip. */
  hint?: ReactNode;
  /** Colour of the value and icon (heart rate in red, power off target); wins over `emphasis`. */
  tone?: Tone;
}

const VALUE_SIZE = {
  sheet: { primary: '4rem', secondary: '2rem' },
  hud: { primary: 'clamp(4.5rem, 11.2vmin, 8rem)', secondary: 'clamp(3rem, 7.4vmin, 5.25rem)' },
} as const;

/** A live figure of the workout player (sheet 2 "Odtwarzacz treningu"): icon + label over an italic number. */
export default function PlayerReadout({ icon, label, value, emphasis = 'secondary', target, size = 'sheet', unit, hint, tone }: PlayerReadoutProps) {
  const tokens = useTokens();
  const primary = emphasis === 'primary';
  const hud = size === 'hud';
  const ink = tone ? (theme: Parameters<typeof toneSwatch>[0]) => toneSwatch(theme, tone).ink : primary ? tokens.action.primary : 'text.primary';
  const iconInk = tone ? (theme: Parameters<typeof toneSwatch>[0]) => toneSwatch(theme, tone).fill : primary ? tokens.action.primary : 'text.primary';
  return (
    <Box sx={{ minWidth: 0 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        {icon ? <Box aria-hidden sx={{ display: 'flex', color: iconInk, '& svg': { fontSize: hud ? tokens.icon.lg : tokens.icon.md } }}>{icon}</Box> : null}
        <Typography variant={hud ? 'h4' : 'body1'} component={hud ? 'span' : 'p'} sx={hud ? { fontSize: '1.25rem' } : undefined}>{label}</Typography>
      </Stack>
      <Stack direction="row" spacing={hud ? 1.5 : 2.5} sx={{ alignItems: hud ? 'baseline' : 'center', mt: primary || hud ? 0 : 0.5 }}>
        <Typography variant="hero" component="p" sx={{
          whiteSpace: 'nowrap', fontSize: VALUE_SIZE[size][emphasis], color: ink,
          ...(hud && { lineHeight: 1.05, fontVariantNumeric: 'tabular-nums', pr: '0.06em' }),
        }}>
          {value}
        </Typography>
        {unit ? <Typography component="span" sx={{ color: 'text.secondary', fontWeight: tokens.type.weight.medium, fontSize: hud ? `calc(${VALUE_SIZE[size][emphasis]} * ${primary ? 0.36 : 0.3})` : '1rem', ...(primary && hud && tokens.type.display) }}>{unit}</Typography> : null}
        {target}
      </Stack>
      {hint ? <Box sx={{ mt: hud ? 0.75 : 0.5, color: 'text.secondary', fontSize: hud ? '1.25rem' : '0.875rem' }}>{hint}</Box> : null}
    </Box>
  );
}
