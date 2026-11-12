import { Box, ButtonBase, Tooltip } from '@mui/material';
import { alpha } from '@mui/material/styles';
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
  /** The app's rail: a hairline on its right edge (sheet 2 left column). */
  bordered?: boolean;
}

/** Narrow vertical navigation (sheet 1 "Pasek nawigacji"): icons with tooltip labels; hover lifts a slate tile, the current section is an accent-framed tile. */
export default function IconRail({ groups, ariaLabel, header, footer, bordered = false }: IconRailProps) {
  const tokens = useTokens();
  return (
    <Box component="nav" aria-label={ariaLabel} sx={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, py: 2, width: 76, height: '100%',
      borderRight: bordered ? `1px solid ${tokens.surfaceBorder}` : 0,
    }}>
      {header}
      {groups.map((group, index) => (
        <Box key={group[0]?.key ?? index} sx={{
          display: 'flex', flexDirection: 'column', gap: 0.75, py: 1,
          borderTop: index > 0 ? `1px solid ${tokens.surfaceBorder}` : 'none',
        }}>
          {group.map(item => (
            <Tooltip key={item.key} title={item.label} placement="right">
              <ButtonBase component={NavLink} to={item.to} end={item.to === '/'} aria-label={item.label} sx={{
                width: 48, height: 42, borderRadius: `${tokens.radius.panel - 2}px`, border: '1px solid transparent',
                color: 'text.primary', transition: tokens.transition,
                '& svg': { fontSize: tokens.icon.lg },
                '&:hover': { bgcolor: tokens.surfaceBorder },
                '&.active': {
                  color: tokens.action.primary, bgcolor: alpha(tokens.action.primary, 0.14), borderColor: alpha(tokens.action.primary, 0.22),
                  boxShadow: `inset 2px 0 0 ${tokens.action.primary}, 0 0 14px ${alpha(tokens.action.primary, 0.18)}`,
                },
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
