import { Tab, Tabs } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { useTokens } from './tokens';

import type { ReactElement } from 'react';

export interface SegmentedTabsItem {
  value: string;
  label: string;
  icon?: ReactElement;
}

export interface SegmentedTabsProps {
  items: SegmentedTabsItem[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
}

/** In-screen navigation (sheet 1 "Zakładki"): tabs in an inset box, the current one in accent with a glowing underline. */
export default function SegmentedTabs({ items, value, onChange, ariaLabel }: SegmentedTabsProps) {
  const tokens = useTokens();
  return (
    <Tabs value={value} onChange={(_, next: string) => onChange(next)} aria-label={ariaLabel}
      variant="scrollable" scrollButtons={false}
      sx={{
        minHeight: 50, px: 0.75,
        background: tokens.panel.inset, border: `1px solid ${tokens.panel.insetBorder}`, borderRadius: `${tokens.radius.inset}px`,
        '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0', bgcolor: tokens.action.primary, boxShadow: `0 0 10px ${alpha(tokens.action.primary, 0.6)}` },
      }}>
      {items.map(item => (
        <Tab key={item.value} value={item.value} label={item.label} icon={item.icon} iconPosition="start"
          sx={{
            minHeight: 48, px: 1.5, minWidth: 0, gap: 0.5, color: 'text.primary', fontSize: '0.875rem', fontWeight: tokens.type.weight.regular,
            '& .MuiTab-icon': { mr: 0.75, fontSize: tokens.icon.md, color: 'text.secondary' },
            '&.Mui-selected': { color: tokens.action.primaryInk, '& .MuiTab-icon': { color: tokens.action.primary } },
          }} />
      ))}
    </Tabs>
  );
}
