import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import { Box, InputBase, MenuItem, Select } from '@mui/material';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface FilterSelectOption {
  value: string;
  label: string;
}

export interface FilterSelectProps {
  value: string;
  options: FilterSelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  /** Leading icon (calendar for a period, route for a route…). */
  icon?: ReactNode;
  /** Small caption above the value (history filters: "Sport", "Zakres dat"). */
  label?: string;
  /** Shown closed instead of the chosen option's label (a preset that reads as its dates: "20.08.2026 – 11.11.2026"). */
  valueLabel?: string;
}

/** Single-choice dropdown for filters and periods (sheet 1 "Lista rozwijana"). */
export default function FilterSelect({ value, options, onChange, ariaLabel, icon, label, valueLabel }: FilterSelectProps) {
  const tokens = useTokens();
  return (
    <Select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      inputProps={{ 'aria-label': ariaLabel }}
      input={<InputBase />}
      // the outlined default adds `notched` for displayEmpty, which InputBase leaks to the DOM
      variant="standard"
      displayEmpty
      IconComponent={KeyboardArrowDownRoundedIcon}
      renderValue={label ? (selected) => (
        <Box component="span" sx={{ display: 'flex', flexDirection: 'column', lineHeight: 1.25 }}>
          <Box component="span" sx={{ fontSize: '0.75rem', fontWeight: tokens.type.weight.regular }}>{label}</Box>
          <Box component="span" sx={{ fontWeight: tokens.type.weight.label }}>{valueLabel ?? options.find((o) => o.value === selected)?.label}</Box>
        </Box>
      ) : (selected) => (
        // its own box, so a long name ends in "…" before the arrow
        <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{valueLabel ?? options.find((o) => o.value === selected)?.label}</Box>
      )}
      startAdornment={icon ? <Box aria-hidden sx={{ display: 'flex', mr: 2, color: 'text.primary', '& svg': { fontSize: tokens.icon.md + 2 } }}>{icon}</Box> : undefined}
      sx={{
        width: '100%', height: label ? 54 : tokens.control.input, pl: 2,
        background: tokens.panel.inset, border: `1px solid ${tokens.panel.insetBorder}`, borderRadius: `${tokens.radius.panel}px`,
        fontSize: '0.875rem', fontWeight: tokens.type.weight.medium, transition: tokens.transition,
        '& .MuiSelect-select': { py: 0, pr: '40px !important', display: 'flex', alignItems: 'center' },
        '& .MuiSelect-icon': { right: 12, color: 'text.primary' },
        '&:hover': { borderColor: tokens.surfaceStrongBorder },
        '&.Mui-focused': { borderColor: tokens.action.primary, boxShadow: tokens.focusRing },
      }}
    >
      {options.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
    </Select>
  );
}
