import { Box } from '@mui/material';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface AppTopBarProps {
  /** Logo tile + product name. */
  brand: ReactNode;
  /** Menu toggle next to the brand. */
  menu?: ReactNode;
  /** Usually a `SearchField`. */
  search?: ReactNode;
  /** Right-hand cluster: data-source chip, round actions, avatar. */
  actions?: ReactNode;
}

/** The fixed application bar (sheet 2 "Górny pasek"): brand, menu, search, actions in one framed row. */
export default function AppTopBar({ brand, menu, search, actions }: AppTopBarProps) {
  const tokens = useTokens();
  return (
    <Box component="header" sx={{
      display: 'flex', alignItems: 'center', gap: 2, minHeight: 56, px: 2,
      background: tokens.panel.inset, border: `1px solid ${tokens.panel.insetBorder}`, borderRadius: `${tokens.radius.panel}px`,
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0, pr: { md: 2 }, borderRight: { md: `1px solid ${tokens.panel.divider}` } }}>{brand}</Box>
      {menu ? <Box sx={{ flexShrink: 0, display: 'flex' }}>{menu}</Box> : null}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center' }}>
        {search ? <Box sx={{ width: '100%', maxWidth: 380, ml: { md: 6 } }}>{search}</Box> : null}
      </Box>
      {actions ? <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexShrink: 0 }}>{actions}</Box> : null}
    </Box>
  );
}
