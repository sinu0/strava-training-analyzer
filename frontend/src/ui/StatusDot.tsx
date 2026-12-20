import { Box } from '@mui/material';

import { getAppThemeTokens } from '@/theme/theme';

import type { ComponentPropsWithRef } from 'react';

/** Extra div props (ref, handlers) let a `Tooltip` wrap the dot directly. */
export interface StatusDotProps extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  /** With a label the dot is a named image; without one it is decorative (put the text beside it). */
  label?: string;
  size?: number;
}

/** Small glowing green dot: a live "all good" signal (data stays local, connected). */
export default function StatusDot({ label, size = 8, ...props }: StatusDotProps) {
  return (
    <Box
      {...props}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      sx={(theme) => ({ width: size, height: size, flexShrink: 0, borderRadius: '50%', bgcolor: theme.palette.success.main, boxShadow: getAppThemeTokens(theme).glow.success })}
    />
  );
}
