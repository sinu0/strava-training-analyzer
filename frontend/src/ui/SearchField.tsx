import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { InputBase } from '@mui/material';

import { useTokens } from './tokens';

export interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Accessible name; defaults to the placeholder. */
  ariaLabel?: string;
  onSubmit?: (value: string) => void;
}

/** Pill search input with a leading magnifier (sheet 1 "Pole wyszukiwania"). */
export default function SearchField({ value, onChange, placeholder, ariaLabel, onSubmit }: SearchFieldProps) {
  const tokens = useTokens();
  return (
    <InputBase
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => { if (event.key === 'Enter') onSubmit?.(value); }}
      placeholder={placeholder}
      inputProps={{ 'aria-label': ariaLabel ?? placeholder, type: 'search' }}
      startAdornment={<SearchRoundedIcon aria-hidden sx={{ fontSize: tokens.icon.md + 2, color: 'text.primary', mr: 1.5 }} />}
      sx={{
        width: '100%', height: tokens.control.input, px: 2,
        bgcolor: tokens.surfaceMuted, border: `1px solid ${tokens.surfaceBorder}`, borderRadius: `${tokens.radius.pill}px`,
        fontSize: '0.875rem', fontWeight: tokens.type.weight.medium, transition: tokens.transition,
        '& input::placeholder': { color: 'text.primary', opacity: 0.86 },
        '& input::-webkit-search-cancel-button': { display: 'none' },
        '&:hover': { borderColor: tokens.surfaceStrongBorder },
        '&.Mui-focused': { borderColor: tokens.action.primary, boxShadow: tokens.focusRing },
      }}
    />
  );
}
