import { Box, ButtonBase } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface ChoiceListItem {
  value: string;
  label: string;
  icon?: ReactNode;
  /** Figure on the right (items in the category). */
  count?: number;
}

export interface ChoiceListProps {
  items: ChoiceListItem[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
}

/**
 * Vertical single-choice list (plan library "Typ treningu"): icon, label and count per row, the pick filled with an
 * accent fade. On phones it scrolls sideways.
 */
export default function ChoiceList({ items, value, onChange, ariaLabel }: ChoiceListProps) {
  const tokens = useTokens();
  const accent = tokens.action.primary;
  return (
    <Box role="group" aria-label={ariaLabel} sx={{
      display: 'flex', flexDirection: { xs: 'row', md: 'column' }, gap: 0.5, overflowX: { xs: 'auto', md: 'visible' }, pb: { xs: 0.5, md: 0 },
    }}>
      {items.map((item) => {
        const on = item.value === value;
        return (
          <ButtonBase key={item.value} aria-pressed={on} onClick={() => onChange(item.value)} sx={{
            display: 'flex', alignItems: 'center', gap: 1.75, flexShrink: 0, minHeight: 40, px: 1.5, textAlign: 'left',
            borderRadius: `${tokens.radius.control}px`, border: '1px solid', borderColor: on ? alpha(accent, 0.35) : 'transparent',
            background: on ? `linear-gradient(90deg, ${alpha(accent, 0.5)}, ${alpha(accent, 0.1)})` : 'transparent',
            color: 'text.primary', fontSize: '0.875rem', fontWeight: on ? tokens.type.weight.display : tokens.type.weight.regular,
            transition: tokens.transition,
            '& svg': { fontSize: tokens.icon.md, color: on ? 'text.primary' : 'text.secondary' },
            '&:hover': { bgcolor: on ? undefined : tokens.hoverOverlay },
            '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
          }}>
            {item.icon}
            <Box component="span" sx={{ flex: 1, whiteSpace: 'nowrap' }}>{item.label}</Box>
            {item.count != null ? (
              <Box component="span" sx={{ ml: 1, fontVariantNumeric: 'tabular-nums', fontWeight: tokens.type.weight.regular, color: on ? 'text.primary' : 'text.secondary' }}>{item.count}</Box>
            ) : null}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
