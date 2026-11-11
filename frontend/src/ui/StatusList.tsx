import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, ButtonBase, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

import IconBubble from './IconBubble';
import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface StatusListProps {
  children: ReactNode;
  ariaLabel?: string;
}

/** Divided list that replaces a mosaic of equal cards; holds `StatusRow`s. */
export function StatusList({ children, ariaLabel }: StatusListProps) {
  const tokens = useTokens();
  return (
    <Box component="ul" aria-label={ariaLabel} sx={{
      listStyle: 'none', m: 0, p: 0,
      '& > li + li': { borderTop: `1px solid ${tokens.surfaceBorder}` },
    }}>
      {children}
    </Box>
  );
}

export interface StatusRowProps {
  icon?: ReactNode;
  label: ReactNode;
  description?: ReactNode;
  /** Value slot on the right: text, `EmptyValue`, `ProgressTrack`, `StatusPill`. */
  children?: ReactNode;
  /** Makes the whole row a link with an arrow. */
  to?: string;
}

/** One row of a `StatusList`: icon, label + description, value on the right. */
export function StatusRow({ icon, label, description, children, to }: StatusRowProps) {
  const tokens = useTokens();
  const content = (
    <>
      {icon ? <IconBubble size="sm">{icon}</IconBubble> : null}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body1" sx={{ fontWeight: tokens.type.weight.label }}>{label}</Typography>
        {description ? <Typography variant="body2" sx={{ color: 'text.secondary' }}>{description}</Typography> : null}
      </Box>
      {children ? <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>{children}</Box> : null}
      {to ? <ChevronRightIcon aria-hidden sx={{ color: 'text.secondary' }} /> : null}
    </>
  );
  const row = { display: 'flex', alignItems: 'center', gap: 2, py: 1.5, px: 1, width: '100%', textAlign: 'left' } as const;
  return (
    <li>
      {to ? (
        <ButtonBase component={RouterLink} to={to} sx={{
          ...row, borderRadius: `${tokens.radius.control}px`, transition: tokens.transition,
          '&:hover': { bgcolor: tokens.hoverOverlay }, '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
        }}>
          {content}
        </ButtonBase>
      ) : <Box sx={row}>{content}</Box>}
    </li>
  );
}
