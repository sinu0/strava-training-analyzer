import { BottomNavigation, BottomNavigationAction, Box } from '@mui/material';

import { getAppThemeTokens } from '@/theme/theme';

import type { ReactNode } from 'react';

export interface BottomTabBarItem {
  value: string;
  label: string;
  icon: ReactNode;
}

export interface BottomTabBarProps {
  ariaLabel: string;
  items: BottomTabBarItem[];
  value: string;
  onChange: (value: string) => void;
}

/** Phone tab bar pinned to the bottom edge (hidden from `md` up): icon over label, the current tab in accent ink. */
export default function BottomTabBar({ ariaLabel, items, value, onChange }: BottomTabBarProps) {
  return (
    <Box
      component="nav"
      aria-label={ariaLabel}
      sx={(theme) => {
        const tokens = getAppThemeTokens(theme);
        return {
          display: { xs: 'block', md: 'none' },
          position: 'fixed', left: 0, right: 0, bottom: 0, pb: 'env(safe-area-inset-bottom)', zIndex: theme.zIndex.appBar,
          border: `1px solid ${tokens.surfaceBorder}`, borderBottom: 'none',
          borderTopLeftRadius: tokens.radius.card, borderTopRightRadius: tokens.radius.card,
          boxShadow: tokens.cardShadow, bgcolor: theme.palette.background.paper,
        };
      }}
    >
      <BottomNavigation
        showLabels
        value={value}
        onChange={(_, nextValue: string) => onChange(nextValue)}
        sx={(theme) => {
          const tokens = getAppThemeTokens(theme);
          return {
            height: 68,
            bgcolor: 'transparent',
            '& .MuiBottomNavigationAction-root': { minWidth: 0, maxWidth: 'none', color: 'text.secondary', px: 0.5, gap: 0.5 },
            '& .MuiSvgIcon-root': { fontSize: tokens.icon.lg },
            '& .MuiBottomNavigationAction-label, & .MuiBottomNavigationAction-label.Mui-selected': { fontSize: '0.75rem', fontWeight: tokens.type.weight.medium },
            '& .Mui-selected, & .Mui-selected .MuiBottomNavigationAction-label': { color: tokens.action.primaryInk, fontWeight: tokens.type.weight.label },
          };
        }}
      >
        {items.map((item) => <BottomNavigationAction key={item.value} value={item.value} label={item.label} icon={item.icon} />)}
      </BottomNavigation>
    </Box>
  );
}
