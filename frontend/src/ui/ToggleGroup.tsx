import { ButtonBase, Stack } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface ToggleGroupItem {
  value: string;
  label: string;
  icon?: ReactNode;
  /** Not available now (e.g. ERG without a connected trainer): shown faded, not clickable. */
  disabled?: boolean;
}

export interface ToggleGroupProps {
  items: ToggleGroupItem[];
  /** A list makes it a multi-select (each pick pressed on its own); `onChange` still reports the clicked item. */
  value: string | readonly string[];
  onChange: (value: string) => void;
  ariaLabel: string;
  /** pills — separate outlined pills (chart series, sheet 2); segmented — one framed track, the pick framed in accent (history views). */
  variant?: 'pills' | 'segmented';
}

/** Single-choice switch (series, view) or multi-select pills: the current option framed and tinted in the accent. */
export default function ToggleGroup({ items, value, onChange, ariaLabel, variant = 'pills' }: ToggleGroupProps) {
  const tokens = useTokens();
  const accent = tokens.action.primary;
  const segmented = variant === 'segmented';
  // light mode keeps the tint faint so the accent ink stays at AA
  const tint = tokens.mode === 'light' ? 0.07 : 0.14;
  return (
    <Stack direction="row" spacing={1} useFlexGap role="group" aria-label={ariaLabel} sx={segmented ? {
      p: 0.5, border: `1px solid ${tokens.panel.insetBorder}`, borderRadius: `${tokens.radius.pill}px`, background: tokens.panel.inset,
    } : { flexWrap: 'wrap' }}>
      {items.map((item) => {
        const on = typeof value === 'string' ? item.value === value : value.includes(item.value);
        return (
          <ButtonBase key={item.value} aria-pressed={on} disabled={item.disabled} onClick={() => onChange(item.value)} sx={{
            gap: segmented ? 1.25 : 0.75, height: segmented ? 42 : 32, px: segmented ? 2.25 : 1.5, borderRadius: `${tokens.radius.pill}px`,
            fontSize: segmented ? '0.875rem' : '0.8125rem', fontWeight: tokens.type.weight.medium,
            border: '1px solid', borderColor: on ? accent : segmented ? 'transparent' : tokens.surfaceStrongBorder,
            bgcolor: on ? alpha(accent, tint) : segmented ? 'transparent' : tokens.surfaceSubtle,
            color: on ? tokens.action.primaryInk : 'text.primary', boxShadow: on && segmented ? `0 0 14px ${alpha(accent, 0.25)}` : 'none',
            transition: tokens.transition,
            '& svg': { fontSize: segmented ? tokens.icon.md : tokens.icon.sm },
            '&:hover': { bgcolor: on ? alpha(accent, tint + 0.03) : tokens.hoverOverlay },
            '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
            '&.Mui-disabled': { opacity: 0.45 },
          }}>
            {item.icon}{item.label}
          </ButtonBase>
        );
      })}
    </Stack>
  );
}
