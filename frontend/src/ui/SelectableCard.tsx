import { Box } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface SelectableCardProps {
  children: ReactNode;
  /** Category colour of the item (lap intensity, zone): a thin stripe down the left edge. */
  stripe?: string;
  /** Best of its set (peak-power lap): warning-tinted frame and fill. */
  record?: boolean;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

/** Card in a list of comparable items (laps) that reacts to hover and click; content below the stripe is free-form. */
export default function SelectableCard({ children, stripe, record = false, onClick, onMouseEnter, onMouseLeave }: SelectableCardProps) {
  const tokens = useTokens();
  const warning = tokens.tone.warning.fill;
  return (
    <Box
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      sx={{
        position: 'relative', overflow: 'hidden', cursor: onClick ? 'pointer' : undefined,
        borderRadius: `${tokens.radius.inset}px`, border: '1px solid', transition: tokens.transition,
        background: record ? alpha(warning, 0.08) : tokens.panel.inset,
        borderColor: record ? alpha(warning, 0.42) : tokens.panel.insetBorder,
        '&:hover': {
          borderColor: record ? alpha(warning, 0.7) : alpha(tokens.action.primary, 0.58),
          background: record ? alpha(warning, 0.1) : tokens.surfaceSubtle,
        },
        ...(stripe && { pl: '4px', '&::before': { content: '""', position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: stripe } }),
      }}
    >
      {children}
    </Box>
  );
}
