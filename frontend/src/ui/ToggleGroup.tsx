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

interface SingleChoice {
  multiple?: false;
  value: string;
  onChange: (value: string) => void;
}

/** Several options on at once (chart series); `onChange` gets the new set, the caller may refuse an empty one. */
interface MultipleChoice {
  multiple: true;
  value: string[];
  onChange: (value: string[]) => void;
}

export type ToggleGroupProps = (SingleChoice | MultipleChoice) & {
  items: ToggleGroupItem[];
  ariaLabel: string;
  /** pills — separate outlined pills (chart series, sheet 2); segmented — one framed track, the pick framed in accent (history views). */
  variant?: 'pills' | 'segmented';
};

/** Single- or multi-choice switch (series, view): the current option framed and tinted in the accent. */
export default function ToggleGroup(props: ToggleGroupProps) {
  const { items, ariaLabel, variant = 'pills' } = props;
  const tokens = useTokens();
  const accent = tokens.action.primary;
  const segmented = variant === 'segmented';
  // five modes of the cockpit still fit a phone
  const tight = segmented && items.length > 4;
  // light mode keeps the tint faint so the accent ink stays at AA
  const tint = tokens.mode === 'light' ? 0.07 : 0.14;
  return (
    <Stack direction="row" spacing={segmented ? { xs: 0.25, sm: 1 } : 1} useFlexGap role="group" aria-label={ariaLabel} sx={segmented ? {
      p: 0.5, border: `1px solid ${tokens.panel.insetBorder}`, borderRadius: `${tokens.radius.pill}px`, background: tokens.panel.inset,
    } : { flexWrap: 'wrap' }}>
      {items.map((item) => {
        const on = props.multiple ? props.value.includes(item.value) : item.value === props.value;
        const pick = () => {
          if (!props.multiple) props.onChange(item.value);
          else props.onChange(on ? props.value.filter(value => value !== item.value) : [...props.value, item.value]);
        };
        return (
          <ButtonBase key={item.value} aria-pressed={on} disabled={item.disabled} onClick={pick} sx={{
            gap: segmented ? { xs: 0.5, sm: 1.25 } : 0.75, height: segmented ? 42 : 32, px: tight ? { xs: 0.75, sm: 2.25 } : segmented ? { xs: 1.25, sm: 2.25 } : 1.5, ...(tight && { flexGrow: { xs: 1, sm: 0 } }), borderRadius: `${tokens.radius.pill}px`,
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
