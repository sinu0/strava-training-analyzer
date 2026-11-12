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
  /** framed — the bar as a panel (sheet 2); flat — the app shell's bar: no frame, a hairline under it (screen mockups). */
  variant?: 'framed' | 'flat';
}

/** The fixed application bar (sheet 2 "Górny pasek"): brand, menu, search, actions in one framed row. */
export default function AppTopBar({ brand, menu, search, actions, variant = 'framed' }: AppTopBarProps) {
  const tokens = useTokens();
  const framed = variant === 'framed';
  return (
    <Box component="header" sx={{
      display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, minHeight: framed ? 56 : 60, px: 2,
      ...(framed
        ? { background: tokens.panel.inset, border: `1px solid ${tokens.panel.insetBorder}`, borderRadius: `${tokens.radius.panel}px` }
        : { bgcolor: tokens.topBar, borderBottom: `1px solid ${tokens.surfaceBorder}`, backdropFilter: 'blur(18px)' }),
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0, minWidth: 0, pr: { md: framed ? 2 : 0 }, borderRight: { md: framed ? `1px solid ${tokens.panel.divider}` : 0 } }}>{brand}</Box>
      {menu ? <Box sx={{ flexShrink: 0, display: 'flex' }}>{menu}</Box> : null}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center' }}>
        {search ? <Box sx={{ width: '100%', maxWidth: 380, ml: { md: framed ? 6 : 0 }, display: { xs: 'none', sm: 'block' } }}>{search}</Box> : null}
      </Box>
      {actions ? <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.75, sm: 1.25 }, flexShrink: 0 }}>{actions}</Box> : null}
    </Box>
  );
}
