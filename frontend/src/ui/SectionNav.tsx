import { Box, Tab, Tabs, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';

import { useTokens } from './tokens';

import type { ReactElement } from 'react';

export interface SectionNavItem<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  icon?: ReactElement;
}

export interface SectionNavProps<T extends string = string> {
  items: SectionNavItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  /** Prefix of the tab / panel ids (`<prefix>-tab-<value>`, `<prefix>-panel-<value>`); the panel uses `sectionPanelProps`. */
  idPrefix: string;
}

export const sectionTabId = (prefix: string, value: string) => `${prefix}-tab-${value}`;
export const sectionPanelId = (prefix: string, value: string) => `${prefix}-panel-${value}`;
/** Props of the `tabpanel` the nav controls. */
export const sectionPanelProps = (prefix: string, value: string) => ({ role: 'tabpanel', id: sectionPanelId(prefix, value), 'aria-labelledby': sectionTabId(prefix, value) });

/** Section navigation of a long screen (Settings): a divided vertical list (icon, label, description) on desktop, a scrollable tab strip on phones. */
export default function SectionNav<T extends string>({ items, value, onChange, ariaLabel, idPrefix }: SectionNavProps<T>) {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('md'));
  const tokens = useTokens();
  return (
    <Tabs
      value={value}
      onChange={(_event, next: T) => onChange(next)}
      orientation={desktop ? 'vertical' : 'horizontal'}
      variant="scrollable"
      scrollButtons={desktop ? false : 'auto'}
      allowScrollButtonsMobile
      aria-label={ariaLabel}
      sx={{
        borderBottom: { xs: `1px solid ${tokens.panel.divider}`, md: 0 },
        '& .MuiTabs-indicator': desktop ? { left: 0, right: 'auto', width: 3, borderRadius: '0 3px 3px 0' } : {},
        '& .MuiTab-root': desktop
          ? {
            alignItems: 'center', justifyContent: 'flex-start', textAlign: 'left', minHeight: 60, px: 2, py: 1.25, maxWidth: 'none', gap: 1.5,
            borderBottom: `1px solid ${tokens.panel.divider}`, '&:last-of-type': { borderBottom: 0 },
            '& > .MuiTab-icon': { mr: 0, fontSize: tokens.icon.md },
          }
          : { minHeight: 48 },
      }}
    >
      {items.map((item) => (
        <Tab
          key={item.value}
          value={item.value}
          id={sectionTabId(idPrefix, item.value)}
          aria-controls={sectionPanelId(idPrefix, item.value)}
          aria-label={item.label}
          icon={item.icon}
          iconPosition="start"
          label={desktop ? (
            <Box component="span" sx={{ display: 'block', textAlign: 'left', minWidth: 0 }}>
              <Typography component="span" variant="body2" sx={{ display: 'block', fontWeight: tokens.type.weight.label, textTransform: 'none' }}>{item.label}</Typography>
              {item.description ? <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary', textTransform: 'none' }}>{item.description}</Typography> : null}
            </Box>
          ) : item.label}
        />
      ))}
    </Tabs>
  );
}
