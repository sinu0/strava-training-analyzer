import { Box, ButtonBase, Tooltip } from '@mui/material';
import { NavLink } from 'react-router-dom';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface IconRailItem {
  key: string;
  label: string;
  to: string;
  icon: ReactNode;
}

export interface IconRailProps {
  /** Groups are separated by a hairline (main sections / tools / account). */
  groups: IconRailItem[][];
  ariaLabel: string;
  header?: ReactNode;
  footer?: ReactNode;
}

/** Narrow vertical navigation: icons with tooltip labels, the current section as an orange tile. */
export default function IconRail({ groups, ariaLabel, header, footer }: IconRailProps) {
  const tokens = useTokens();
  return (
    <Box component="nav" aria-label={ariaLabel} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, py: 2, width: 72, height: '100%' }}>
      {header}
      {groups.map((group, index) => (
        <Box key={group[0]?.key ?? index} sx={{
          display: 'flex', flexDirection: 'column', gap: 0.75, py: 1,
          borderTop: index > 0 ? `1px solid ${tokens.surfaceBorder}` : 'none',
        }}>
          {group.map(item => (
            <Tooltip key={item.key} title={item.label} placement="right">
              <ButtonBase component={NavLink} to={item.to} end={item.to === '/'} aria-label={item.label} sx={{
                width: tokens.control.md, height: tokens.control.md, borderRadius: `${tokens.radius.control}px`,
                color: 'text.secondary', transition: tokens.transition,
                '& svg': { fontSize: tokens.icon.lg },
                '&:hover': { bgcolor: tokens.hoverOverlay, color: 'text.primary' },
                '&.active': { bgcolor: tokens.activeOverlay, color: tokens.action.primaryInk },
                '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
              }}>
                {item.icon}
              </ButtonBase>
            </Tooltip>
          ))}
        </Box>
      ))}
      {footer ? <Box sx={{ mt: 'auto' }}>{footer}</Box> : null}
    </Box>
  );
}
