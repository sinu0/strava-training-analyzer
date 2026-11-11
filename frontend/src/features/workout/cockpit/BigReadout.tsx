import { Box, Stack, Typography } from '@mui/material';

import { getAppThemeTokens } from '@/theme/theme';
import { toneColor, type Tone } from '@/ui';

import type { ReactNode } from 'react';

/** Sized on the shorter screen side so a landscape phone and a 1–2 m tablet both stay readable. */
const VALUE_SIZE = {
  hero: 'clamp(4.5rem, 14vmin, 10rem)',
  clock: 'clamp(3.75rem, 11.5vmin, 8.5rem)',
  side: 'clamp(3rem, 8.5vmin, 6rem)',
} as const;

/** Phone on the handlebar in landscape: wide but short, below the `md` breakpoint. */
export const SHORT_LANDSCAPE = '@media (orientation: landscape) and (max-height: 520px)';

export type BigReadoutSize = keyof typeof VALUE_SIZE;

interface BigReadoutProps {
  label: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  icon?: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
  size?: BigReadoutSize;
  align?: 'left' | 'center' | 'right';
  /** `below` puts the label under the value (countdown "do końca kroku"). */
  labelPosition?: 'above' | 'below';
}

/** Distance-readable number in the display italic: label, value, unit, optional hint. */
export default function BigReadout({
  label, value, unit, icon, hint, tone, size = 'side', align = 'center', labelPosition = 'above',
}: BigReadoutProps) {
  const justify = align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';
  const labelNode = (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', justifyContent: justify }}>
      {icon ? (
        <Box sx={(theme) => ({ display: 'flex', color: tone && tone !== 'neutral' ? toneColor(theme, tone) : 'text.secondary', '& svg': { fontSize: getAppThemeTokens(theme).icon.md } })}>
          {icon}
        </Box>
      ) : null}
      <Typography variant="subtitle1" component="span" sx={{ color: 'text.secondary', fontWeight: 650 }}>{label}</Typography>
    </Stack>
  );
  return (
    <Box sx={{ minWidth: 0, textAlign: align }}>
      {labelPosition === 'above' ? labelNode : null}
      <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', justifyContent: justify }}>
        <Typography
          component="span"
          sx={(theme) => ({
            ...getAppThemeTokens(theme).type.display,
            fontSize: VALUE_SIZE[size],
            lineHeight: 1,
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
            // italic glyphs overhang to the right; keep the last digit inside the box
            pr: '0.06em',
            color: tone && tone !== 'neutral' ? toneColor(theme, tone) : 'text.primary',
          })}
        >
          {value}
        </Typography>
        {unit ? (
          <Typography component="span" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: `calc(${VALUE_SIZE[size]} * 0.28)` }}>{unit}</Typography>
        ) : null}
      </Stack>
      {labelPosition === 'below' ? labelNode : null}
      {hint ? <Box sx={{ mt: 0.5, color: 'text.secondary', display: 'flex', justifyContent: justify }}>{hint}</Box> : null}
    </Box>
  );
}
