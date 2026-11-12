import { Box, ButtonBase, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useId } from 'react';

import { useTokens } from './tokens';

export interface CheckInScaleProps {
  label: string;
  value: number | null;
  onChange: (value: number) => void;
  max?: number;
  /** Draws the row as a framed box (a single scale on its own); rows inside a check-in panel stay plain. */
  framed?: boolean;
}

/** Subjective 1–max rating (sheet 1 "Skala check-in"): a radio group of pills, the pick ringed in accent. */
export default function CheckInScale({ label, value, onChange, max = 5, framed = false }: CheckInScaleProps) {
  const tokens = useTokens();
  const labelId = useId();
  const accent = tokens.action.primary;
  return (
    <Stack direction="row" sx={{
      alignItems: 'center', gap: 1.5, flexWrap: framed ? 'nowrap' : 'wrap',
      ...(framed && { py: 0.5, pl: 1.75, pr: 0.5, border: `1px solid ${tokens.panel.insetBorder}`, borderRadius: `${tokens.radius.inset}px`, background: tokens.panel.inset }),
    }}>
      <Typography id={labelId} variant="body2" sx={{ fontWeight: tokens.type.weight.label, minWidth: framed ? 0 : 96, flex: framed ? 1 : undefined }}>{label}</Typography>
      <Box role="radiogroup" aria-labelledby={labelId} sx={{ display: 'flex', gap: 1 }}>
        {Array.from({ length: max }, (_, index) => index + 1).map(option => {
          const selected = value === option;
          return (
            <ButtonBase key={option} role="radio" aria-checked={selected} aria-label={`${label} ${option}`}
              onClick={() => onChange(option)}
              sx={{
                width: 42, height: 30, borderRadius: `${tokens.radius.pill}px`,
                border: '1px solid', borderColor: selected ? accent : tokens.surfaceStrongBorder,
                bgcolor: selected ? alpha(accent, 0.1) : tokens.surfaceSubtle, color: 'text.primary',
                boxShadow: selected ? `0 0 12px ${alpha(accent, 0.45)}` : 'none',
                fontSize: '0.875rem', fontWeight: tokens.type.weight.label, transition: tokens.transition,
                '&:hover': { bgcolor: selected ? alpha(accent, 0.14) : tokens.hoverOverlay },
                '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
              }}>
              {option}
            </ButtonBase>
          );
        })}
      </Box>
    </Stack>
  );
}
