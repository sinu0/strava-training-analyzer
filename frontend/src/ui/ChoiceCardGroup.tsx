import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import { Box, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';

import IconBubble from './IconBubble';
import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface ChoiceCardOption<Value extends string> {
  value: Value;
  label: string;
  description: string;
  icon?: ReactNode;
}

interface ChoiceCardGroupProps<Value extends string> {
  value: Value | null;
  options: ChoiceCardOption<Value>[];
  ariaLabel: string;
  disabled?: boolean;
  onChange: (value: Value) => void;
}

/**
 * Exclusive picker drawn as divided status rows (icon, label + description, check on the right).
 * The chosen row gets an orange check and ink, never a filled block. Used by language, theme, AI style.
 */
export default function ChoiceCardGroup<Value extends string>({
  value,
  options,
  ariaLabel,
  disabled = false,
  onChange,
}: ChoiceCardGroupProps<Value>) {
  const tokens = useTokens();
  return (
    <ToggleButtonGroup
      exclusive
      orientation="vertical"
      value={value}
      aria-label={ariaLabel}
      disabled={disabled}
      onChange={(_event, next: Value | null) => {
        if (next) onChange(next);
      }}
      sx={{
        display: 'flex', width: '100%', p: 0, bgcolor: 'transparent', borderRadius: 0,
        '& .MuiToggleButtonGroup-grouped': { borderRadius: '0 !important' },
        '& .MuiToggleButtonGroup-grouped + .MuiToggleButtonGroup-grouped': { borderTop: `1px solid ${tokens.surfaceBorder}` },
      }}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <ToggleButton
            key={option.value}
            value={option.value}
            aria-label={option.label}
            sx={{
              justifyContent: 'flex-start', textAlign: 'left', gap: 2, px: 1, py: 1.5, minHeight: 64,
              color: 'text.primary',
              '&.Mui-selected, &.Mui-selected:hover': { bgcolor: 'transparent', color: 'text.primary', boxShadow: 'none' },
              '&:hover, &.Mui-selected:hover': { bgcolor: tokens.hoverOverlay },
            }}
          >
            {option.icon ? <IconBubble size="sm" tone={selected ? 'primary' : 'neutral'}>{option.icon}</IconBubble> : null}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body1" sx={{ fontWeight: tokens.type.weight.label }}>{option.label}</Typography>
              <Typography variant="body2" color="text.secondary">{option.description}</Typography>
            </Box>
            {selected
              ? <CheckCircleIcon aria-hidden sx={{ color: tokens.action.primaryInk }} />
              : <RadioButtonUncheckedIcon aria-hidden sx={{ color: 'text.disabled' }} />}
          </ToggleButton>
        );
      })}
    </ToggleButtonGroup>
  );
}
