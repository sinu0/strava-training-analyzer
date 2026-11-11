import { Box, ButtonBase, Stack, Typography } from '@mui/material';
import { useId } from 'react';

import { useTokens } from './tokens';

export interface CheckInScaleProps {
  label: string;
  value: number | null;
  onChange: (value: number) => void;
  max?: number;
}

/** Subjective 1–max rating (sleep, legs, motivation) as a radio group of round pills. */
export default function CheckInScale({ label, value, onChange, max = 5 }: CheckInScaleProps) {
  const tokens = useTokens();
  const labelId = useId();
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
      <Typography id={labelId} variant="body2" sx={{ fontWeight: tokens.type.weight.label, minWidth: 96 }}>{label}</Typography>
      <Box role="radiogroup" aria-labelledby={labelId} sx={{ display: 'flex', gap: 1 }}>
        {Array.from({ length: max }, (_, index) => index + 1).map(option => {
          const selected = value === option;
          return (
            <ButtonBase key={option} role="radio" aria-checked={selected} aria-label={`${label} ${option}`}
              onClick={() => onChange(option)}
              sx={{
                minWidth: tokens.control.md, height: tokens.control.sm, px: 1.5, borderRadius: `${tokens.radius.pill}px`,
                border: '1px solid', borderColor: selected ? 'primary.main' : tokens.surfaceStrongBorder,
                bgcolor: selected ? tokens.activeOverlay : 'transparent', color: selected ? tokens.action.primaryInk : 'text.primary',
                fontWeight: tokens.type.weight.label, transition: tokens.transition,
                '&:hover': { bgcolor: selected ? tokens.activeOverlay : tokens.hoverOverlay },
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
