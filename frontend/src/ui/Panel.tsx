import { Box, Stack, Typography, type SxProps, type Theme } from '@mui/material';
import { useId, type ReactNode } from 'react';

import IconBubble from './IconBubble';
import { useTokens, type Tone } from './tokens';

/** default — section panel; hero — the screen's lead panel (accent glow); inset — box nested in a panel; band — accent-framed strip. */
export type PanelVariant = 'default' | 'hero' | 'inset' | 'band';

export interface PanelProps {
  variant?: PanelVariant;
  title?: ReactNode;
  description?: ReactNode;
  /** Icon in a bubble left of the title. */
  icon?: ReactNode;
  iconTone?: Tone;
  /** Right-hand header slot: a link, a chip, a toggle. */
  action?: ReactNode;
  /** Heading level of the title; panels on a page default to h2. */
  headingComponent?: 'h2' | 'h3' | 'h4';
  /** The item the screen is about (the target week of a scenario): accent frame. */
  highlight?: boolean;
  children?: ReactNode;
  /** Layout only (grid placement, size, margins); the look comes from `variant`. */
  sx?: SxProps<Theme>;
}

/** The card of the application (sheet 2 "Panel (karta) – warianty"): surface, optional header, content. */
export default function Panel({ variant = 'default', title, description, icon, iconTone, action, headingComponent = 'h2', highlight = false, children, sx }: PanelProps) {
  const tokens = useTokens();
  const titleId = useId();
  const { panel } = tokens;
  const inset = variant === 'inset';
  const look = {
    default: { background: panel.bg, border: panel.border, shadow: panel.shadow },
    hero: { background: `${panel.heroGlow}, ${panel.bg}`, border: panel.border, shadow: panel.shadow },
    inset: { background: panel.inset, border: panel.insetBorder, shadow: 'none' },
    band: { background: panel.band, border: panel.bandBorder, shadow: panel.bandGlow },
  }[variant];
  const hasHeader = Boolean(title || action);
  return (
    <Box
      component={title ? 'section' : 'div'}
      aria-labelledby={title ? titleId : undefined}
      sx={[
        {
          position: 'relative',
          minWidth: 0,
          background: look.background,
          border: `1px solid ${highlight ? tokens.action.primary : look.border}`,
          borderRadius: `${inset ? tokens.radius.inset : tokens.radius.panel}px`,
          boxShadow: look.shadow,
          px: inset ? 1.75 : 2.5,
          pt: inset ? 1.75 : 0.875,
          pb: inset ? 2 : 2,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {hasHeader ? (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'flex-start', flexWrap: 'wrap', minWidth: 0 }}>
          {icon ? <IconBubble tone={iconTone} sx={{ alignSelf: 'center' }}>{icon}</IconBubble> : null}
          {/* 10rem basis + wrap: a wide action moves under the title instead of squeezing it */}
          <Box sx={{ minWidth: 0, flex: '1 1 10rem' }}>
            {title ? <Typography id={titleId} variant="h4" component={headingComponent}>{title}</Typography> : null}
            {description ? <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>{description}</Typography> : null}
          </Box>
          {action ? <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 1, mt: -0.5, mr: -0.75 }}>{action}</Box> : null}
        </Stack>
      ) : null}
      {children ? <Box sx={{ mt: hasHeader ? 1 : 0, minWidth: 0 }}>{children}</Box> : null}
    </Box>
  );
}
