import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, ButtonBase, Typography, type SxProps, type Theme } from '@mui/material';
import { createContext, useContext, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';

import IconBubble from './IconBubble';
import { useTokens } from './tokens';

/** divided — rows split by hairlines inside a panel (sheet 2 "Wiersz dzielony"); cards — each row is a framed box (sheet 1 "Wiersz listy");
 *  plain — compact rows without lines, quiet labels (the player's session totals). */
export type StatusListVariant = 'divided' | 'cards' | 'plain';

const VariantContext = createContext<StatusListVariant>('divided');

export interface StatusListProps {
  children: ReactNode;
  ariaLabel?: string;
  variant?: StatusListVariant;
  /** Numbered order (ranked efforts): renders an `ol`. */
  ordered?: boolean;
}

/** List of `StatusRow`s; replaces a mosaic of equal cards. */
export function StatusList({ children, ariaLabel, variant = 'divided', ordered = false }: StatusListProps) {
  const tokens = useTokens();
  return (
    <VariantContext.Provider value={variant}>
      <Box component={ordered ? 'ol' : 'ul'} aria-label={ariaLabel} sx={{
        listStyle: 'none', m: 0, p: 0,
        ...(variant === 'divided'
          ? { borderTop: `1px solid ${tokens.panel.divider}`, '& > li': { borderBottom: `1px solid ${tokens.panel.divider}` }, '& > li:last-of-type': { borderBottom: 0 } }
          : variant === 'cards' ? { display: 'grid', gap: 1.5 } : {}),
      }}>
        {children}
      </Box>
    </VariantContext.Provider>
  );
}

export interface StatusRowProps {
  icon?: ReactNode;
  label: ReactNode;
  description?: ReactNode;
  /** Value slot on the right: text, `EmptyValue`, `ProgressTrack`, `StatusPill`. */
  children?: ReactNode;
  /** Makes the whole row a link with an arrow. */
  to?: string;
}

/** One row of a `StatusList`: icon, label + description, value on the right, chevron when it links. */
export function StatusRow({ icon, label, description, children, to }: StatusRowProps) {
  const tokens = useTokens();
  const variant = useContext(VariantContext);
  const cards = variant === 'cards';
  const plain = variant === 'plain';
  const content = (
    <>
      {icon && cards ? <IconBubble size="lg" sx={{ width: 46, height: 46, '& svg': { fontSize: tokens.icon.lg } }}>{icon}</IconBubble> : null}
      {icon && !cards ? <Box aria-hidden sx={{ display: 'flex', color: 'text.primary', '& svg': { fontSize: tokens.icon.md } }}>{icon}</Box> : null}
      <Box sx={{ flex: plain ? '1 1 96px' : '1 1 160px', minWidth: 0 }}>
        <Typography variant={cards ? 'h4' : 'body2'} component="p" sx={cards ? undefined : { fontSize: '0.9375rem', fontWeight: tokens.type.weight.medium, ...(plain && { color: 'text.secondary' }) }}>{label}</Typography>
        {description ? <Typography variant="body2" sx={{ color: cards ? 'text.primary' : 'text.secondary', mt: cards ? 0.25 : 0 }}>{description}</Typography> : null}
      </Box>
      {children ? (
        <Box sx={{ flexShrink: 0, ml: 'auto', display: 'flex', alignItems: 'center', fontSize: '0.9375rem', fontWeight: tokens.type.weight.label }}>{children}</Box>
      ) : null}
      {to ? <ChevronRightIcon aria-hidden sx={{ color: 'text.primary', fontSize: tokens.icon.lg }} /> : null}
    </>
  );
  const row = {
    display: 'flex', flexWrap: 'wrap', alignItems: 'center', width: '100%', textAlign: 'left', color: 'text.primary',
    ...(cards
      ? {
        gap: 2.5, py: 1, pl: 1.75, pr: 1.25,
        background: tokens.panel.inset, border: `1px solid ${tokens.panel.insetBorder}`, borderRadius: `${tokens.radius.inset}px`,
      }
      : plain ? { gap: 1.75, py: 0.75, px: 0 } : { gap: 2, py: 1.25, px: 0.5, minHeight: 44 }),
  } as const;
  return (
    <li>
      {to ? (
        <ButtonBase component={RouterLink} to={to} sx={{
          ...row, transition: tokens.transition,
          ...(cards ? {} : { borderRadius: `${tokens.radius.control}px` }),
          '&:hover': { bgcolor: tokens.hoverOverlay }, '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
        }}>
          {content}
        </ButtonBase>
      ) : <Box sx={row}>{content}</Box>}
    </li>
  );
}

export interface StatusItemProps {
  children: ReactNode;
  /** Tints the row, e.g. while its route is highlighted on a map. */
  highlighted?: boolean;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  /** Layout only (direction, gap, alignment); the look comes from the list. */
  sx?: SxProps<Theme>;
}

/** Free-form row of a `StatusList` for content a `StatusRow` cannot hold (wrapping pills, several actions, a collapsible preview). */
export function StatusItem({ children, highlighted = false, onMouseEnter, onMouseLeave, sx }: StatusItemProps) {
  const tokens = useTokens();
  return (
    <Box component="li" onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} sx={[
      { py: 1.5, px: 1, borderRadius: `${tokens.radius.control}px`, transition: tokens.transition, bgcolor: highlighted ? tokens.hoverOverlay : undefined },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}>
      {children}
    </Box>
  );
}
