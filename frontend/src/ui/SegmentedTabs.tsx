import { Tab, Tabs } from '@mui/material';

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

/** In-screen navigation tabs in an outlined container; scrolls horizontally on the phone. */
export default function SegmentedTabs({ items, value, onChange, ariaLabel }: SegmentedTabsProps) {
  const tokens = useTokens();
  return (
    <Tabs value={value} onChange={(_, next: string) => onChange(next)} aria-label={ariaLabel}
      variant="scrollable" scrollButtons={false}
      sx={{ border: `1px solid ${tokens.surfaceBorder}`, borderRadius: `${tokens.radius.control}px`, px: 1, minHeight: tokens.control.lg }}>
      {items.map(item => (
        <Tab key={item.value} value={item.value} label={item.label} icon={item.icon} iconPosition="start"
          sx={{ minHeight: tokens.control.lg }} />
      ))}
    </Tabs>
  );
}
