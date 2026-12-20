import { Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Toolbar, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { getAppThemeTokens } from '@/theme/theme';

import type { ReactNode } from 'react';

export interface NavDrawerItem {
  key: string;
  label: string;
  icon: ReactNode;
  selected: boolean;
  onClick: () => void;
}

export interface NavDrawerGroup {
  key: string;
  /** Spaced uppercase caption above the group; leave it out for the lead item. */
  label?: string;
  items: NavDrawerItem[];
}

export interface NavDrawerProps {
  open: boolean;
  onClose?: () => void;
  width: number;
  ariaLabel: string;
  /** Brand mark beside the title in the header. */
  brand: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  groups: NavDrawerGroup[];
  /** Pinned under a hairline at the bottom (status line). */
  footer?: ReactNode;
}

function NavButton({ item }: { item: NavDrawerItem }) {
  return (
    <ListItemButton
      selected={item.selected}
      onClick={item.onClick}
      sx={(theme) => {
        const tokens = getAppThemeTokens(theme);
        return {
          mx: 1.25, mb: 0.35, py: 0.95, borderRadius: `${tokens.radius.pill}px`,
          '&:hover': { bgcolor: tokens.hoverOverlay },
          '&.Mui-selected': { bgcolor: alpha(tokens.chart.primary, 0.1), '&:hover': { bgcolor: alpha(tokens.chart.primary, 0.16) } },
        };
      }}
    >
      <ListItemIcon sx={{ minWidth: 34, color: item.selected ? 'primary.main' : 'text.secondary' }}>{item.icon}</ListItemIcon>
      <ListItemText
        primary={item.label}
        slotProps={{ primary: { sx: { fontSize: '0.88rem', fontWeight: item.selected ? 650 : 500, color: item.selected ? 'text.primary' : 'text.secondary' } } }}
      />
    </ListItemButton>
  );
}

/** Phone navigation drawer: brand header, a lead item, labelled groups of pill rows and a status footer. */
export default function NavDrawer({ open, onClose, width, ariaLabel, brand, title, subtitle, groups, footer }: NavDrawerProps) {
  return (
    <Drawer
      variant="temporary"
      open={open}
      onClose={onClose}
      ModalProps={{ keepMounted: true }}
      slotProps={{ paper: { 'aria-label': ariaLabel } }}
      sx={(theme) => ({
        '& .MuiDrawer-paper': {
          width, boxSizing: 'border-box', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column',
          borderRight: `1px solid ${getAppThemeTokens(theme).surfaceBorder}`, bgcolor: theme.palette.background.paper,
        },
      })}
    >
      <Toolbar sx={{ gap: 1.25, px: 2.25, minHeight: 78 }}>
        {brand}
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 700, fontSize: '0.92rem', letterSpacing: '0.05em' }}>{title}</Typography>
          {subtitle ? <Typography variant="caption" component="p" noWrap sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>{subtitle}</Typography> : null}
        </Box>
      </Toolbar>
      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {groups.map((group) => (
          <Box key={group.key}>
            {group.label ? (
              <Typography variant="caption" sx={{ display: 'block', px: 2.75, pt: 2.25, pb: 0.5, fontSize: '0.68rem', fontWeight: 650, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                {group.label}
              </Typography>
            ) : null}
            <List component="div" disablePadding>
              {group.items.map((item) => <NavButton key={item.key} item={item} />)}
            </List>
          </Box>
        ))}
      </Box>
      {footer ? (
        <Box sx={(theme) => ({ borderTop: `1px solid ${getAppThemeTokens(theme).surfaceBorder}`, px: 2.75, pt: 1.5, pb: 1.25 })}>
          {footer}
        </Box>
      ) : null}
    </Drawer>
  );
}
