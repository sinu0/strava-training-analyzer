import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material';

import { StatusRow, useTokens } from '@/ui';

import type { ReactNode } from 'react';

export interface SettingsSectionProps {
  title: ReactNode;
  description?: ReactNode;
  /** Quiet action next to the title (text / outlined button). */
  action?: ReactNode;
  children?: ReactNode;
  /** `h2` on pages without a tab heading (More, Data, Routes); `h3` inside a Settings tab. */
  level?: 'h2' | 'h3';
}

/**
 * One group of a settings tab: display-italic heading + calm description, content (usually a `StatusList`) below.
 * No surface — groups are separated by space and the list dividers.
 * Promotion candidate for `@/ui` (same shape as the Showcase "Stan treningowy" header).
 */
export default function SettingsSection({ title, description, action, children, level = 'h3' }: SettingsSectionProps) {
  const tokens = useTokens();
  return (
    <Box component="section">
      <Stack direction="row" sx={{ gap: 2, alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <Box sx={{ minWidth: 0, flex: '1 1 240px' }}>
          <Typography component={level} variant="h6" sx={tokens.type.display}>{title}</Typography>
          {description ? <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25, maxWidth: 760 }}>{description}</Typography> : null}
        </Box>
        {action ? <Box sx={{ flexShrink: 0 }}>{action}</Box> : null}
      </Stack>
      {children ? <Box sx={{ mt: 1.5 }}>{children}</Box> : null}
    </Box>
  );
}

export interface ActionRowProps {
  icon?: ReactNode;
  label: string;
  description?: ReactNode;
  /** Short visible button text ("Uruchom"); the accessible name becomes "Uruchom: <label>". */
  actionLabel: string;
  onClick: () => void;
  disabled?: boolean;
  pending?: boolean;
  /** Extra content before the button (result note, last run). */
  value?: ReactNode;
  destructive?: boolean;
  /** `false` when the button text already names the action ("Przebuduj heatmapę"). */
  nameWithLabel?: boolean;
}

/** `StatusRow` with a quiet outlined action on the right — replaces stacks of full-width coloured buttons. */
export function ActionRow({ icon, label, description, actionLabel, onClick, disabled, pending, value, destructive, nameWithLabel = true }: ActionRowProps) {
  return (
    <StatusRow icon={icon} label={label} description={description}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        {value}
        <Button
          size="small"
          variant="outlined"
          color={destructive ? 'error' : 'primary'}
          aria-label={nameWithLabel ? `${actionLabel}: ${label}` : undefined}
          disabled={disabled || pending}
          startIcon={pending ? <CircularProgress size={14} color="inherit" /> : null}
          onClick={onClick}
        >
          {actionLabel}
        </Button>
      </Stack>
    </StatusRow>
  );
}

/** Vertical rhythm between `SettingsSection`s of one tab. */
export function SettingsStack({ children }: { children: ReactNode }) {
  return <Stack spacing={{ xs: 3.5, md: 4.5 }}>{children}</Stack>;
}
