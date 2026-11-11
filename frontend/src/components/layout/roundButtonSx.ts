import { getAppThemeTokens } from '@/theme/theme';

import type { Theme } from '@mui/material/styles';

/** Compact round TopBar action: flat surface with a hairline; hover tints it with the token overlay. */
export const roundButtonSx = (theme: Theme) => {
  const tokens = getAppThemeTokens(theme);
  return {
    width: tokens.control.sm,
    height: tokens.control.sm,
    flexShrink: 0,
    bgcolor: tokens.searchPill,
    color: theme.palette.text.primary,
    border: `1px solid ${tokens.surfaceBorder}`,
    transition: tokens.transition,
    '& svg': { fontSize: tokens.icon.sm },
    '&:hover': {
      bgcolor: tokens.searchPill,
      backgroundImage: `linear-gradient(${tokens.hoverOverlay}, ${tokens.hoverOverlay})`,
    },
    '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
    '&.Mui-disabled': {
      bgcolor: tokens.searchPill,
      color: theme.palette.text.secondary,
    },
  };
};
