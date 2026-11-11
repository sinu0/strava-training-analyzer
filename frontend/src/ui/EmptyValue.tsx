import { Box, Typography } from '@mui/material';

export interface EmptyValueProps {
  /** What is missing ("Brak oceny", "Brak danych") — always read by screen readers. */
  label: string;
  /** Show the label next to the dash as calm text; otherwise it is only announced. */
  showLabel?: boolean;
}

const VISUALLY_HIDDEN = {
  border: 0, clip: 'rect(0 0 0 0)', height: '1px', margin: '-1px', overflow: 'hidden', padding: 0,
  position: 'absolute', whiteSpace: 'nowrap', width: '1px',
} as const;

/** Calm "no value" state: a dash in place of a number, never a warning. */
export default function EmptyValue({ label, showLabel = false }: EmptyValueProps) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'baseline', gap: 1, color: 'text.secondary' }}>
      <span aria-hidden="true">–</span>
      {showLabel
        ? <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{label}</Typography>
        : <Box component="span" sx={VISUALLY_HIDDEN}>{label}</Box>}
    </Box>
  );
}
