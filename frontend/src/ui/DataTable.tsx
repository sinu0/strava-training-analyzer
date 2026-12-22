import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { visuallyHidden } from '@mui/utils';
import { Link as RouterLink } from 'react-router-dom';

import { toneSwatch, useTokens, type Tone } from './tokens';

import type { ReactNode } from 'react';

const HIDE_ON_PHONE = { display: { xs: 'none', md: 'table-cell' } } as const;

export interface DataTableColumn {
  key: string;
  label: ReactNode;
  align?: 'left' | 'right' | 'center';
  /** Bold figures (the column the comparison is about). */
  strong?: boolean;
  /** Dropped on phones, where the first cell carries its figure instead (see `PhoneOnly`). */
  hideOnPhone?: boolean;
}

export interface DataTableRow {
  id: string;
  cells: Record<string, ReactNode>;
  /** The current ride / the row the user is on: accent frame. */
  highlight?: boolean;
  /** Opens the row: the first column's content becomes the link, stretched over the whole row; a chevron ends it. */
  to?: string;
  /** Picks the row (a list with a detail beside it): the first column becomes a toggle button stretched over the row, pressed when `highlight`. */
  onClick?: () => void;
}

export interface DataTableProps {
  columns: DataTableColumn[];
  rows: DataTableRow[];
  ariaLabel: string;
  /** md — compact (sheet 2 tables); lg — list screens (history), larger figures and rows. */
  size?: 'md' | 'lg';
  /** Keeps the column names for screen readers only (a list of labelled figures, Analysis "Kluczowe różnice"). */
  hideHeader?: boolean;
}

/** Compact comparison table (sheet 2 "Porównanie przejazdów", "Segmenty"): hairline rows, one accent-framed row. */
export default function DataTable({ columns, rows, ariaLabel, size = 'md', hideHeader = false }: DataTableProps) {
  const tokens = useTokens();
  const accent = tokens.action.primary;
  const frame = `1px solid ${accent}`;
  const lg = size === 'lg';
  // the first cell is long text: it wraps on phones where the table is a list or stands in for hidden columns
  const wrapFirst = lg || columns.some((c) => c.hideOnPhone);
  const links = rows.some((row) => row.to);
  const active = links || rows.some((row) => row.onClick);
  return (
    // without row links nothing inside takes focus: the scroll region itself does, so keyboard users can scroll it (axe scrollable-region-focusable);
    // relative, so visually hidden header labels (absolute) stay inside the scroll box instead of widening the page on phones
    <Box sx={{ position: 'relative', overflowX: 'auto', '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: 2 } }}
      tabIndex={links ? undefined : 0}>
      <Box component="table" aria-label={ariaLabel} sx={{
        width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontVariantNumeric: 'tabular-nums',
        '& th': { textAlign: 'left', fontSize: lg ? '0.875rem' : '0.75rem', fontWeight: tokens.type.weight.regular, color: 'text.primary', pb: lg ? 2 : 1, px: lg ? 1.25 : 0.75, whiteSpace: 'nowrap' },
        '& td': { px: lg ? 1.25 : 0.75, py: lg ? 1 : 0.75, fontSize: lg ? '1.0625rem' : '0.8125rem', borderTop: `1px solid ${tokens.panel.divider}`, whiteSpace: 'nowrap' },
        '& tbody tr': { position: 'relative', transition: tokens.transition },
        ...(active && { '& tbody tr:hover td': { bgcolor: tokens.hoverOverlay }, '& tbody tr:focus-within': { outline: `2px solid ${accent}`, outlineOffset: -2 } }),
        '& tr[data-highlight] td': { bgcolor: alpha(accent, lg ? 0.1 : 0.07), borderTop: frame, borderBottom: frame },
        '& tr[data-highlight] td:first-of-type': { borderLeft: frame, borderRadius: '10px 0 0 10px' },
        '& tr[data-highlight] td:last-of-type': { borderRight: frame, borderRadius: '0 10px 10px 0' },
        '& tr[data-highlight] + tr td': { borderTop: 0 },
        ...(hideHeader && { '& tbody tr:first-of-type td': { borderTop: 0 } }),
      }}>
        <Box component="thead" sx={hideHeader ? visuallyHidden : undefined}>
          <tr>
            {columns.map((c) => <Box component="th" key={c.key} scope="col" style={{ textAlign: c.align ?? 'left' }} sx={c.hideOnPhone ? HIDE_ON_PHONE : undefined}>{c.label}</Box>)}
            {links ? <th aria-hidden /> : null}
          </tr>
        </Box>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} data-highlight={row.highlight || undefined}>
              {columns.map((c, index) => (
                <Box component="td" key={c.key} sx={{
                  textAlign: c.align ?? 'left', fontWeight: c.strong ? tokens.type.weight.label : tokens.type.weight.regular,
                  ...(c.hideOnPhone && HIDE_ON_PHONE), ...(index === 0 && wrapFirst && { '&&': { whiteSpace: { xs: 'normal', md: 'nowrap' } } }),
                }}>
                  {index === 0 && row.to ? (
                    <Box component={RouterLink} to={row.to} sx={{ color: 'inherit', textDecoration: 'none', outline: 'none', '&::after': { content: '""', position: 'absolute', inset: 0 } }}>
                      {row.cells[c.key]}
                    </Box>
                  ) : index === 0 && row.onClick ? (
                    <Box component="button" type="button" onClick={row.onClick} aria-pressed={Boolean(row.highlight)}
                      sx={{ font: 'inherit', color: 'inherit', textAlign: 'inherit', background: 'none', border: 0, p: 0, m: 0, cursor: 'pointer', outline: 'none', '&::after': { content: '""', position: 'absolute', inset: 0 } }}>
                      {row.cells[c.key]}
                    </Box>
                  ) : row.cells[c.key]}
                </Box>
              ))}
              {links ? <td aria-hidden>{row.to ? <ChevronRightIcon sx={{ display: 'block', fontSize: tokens.icon.lg }} /> : null}</td> : null}
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
}

/** A line of the first cell that stands in for `hideOnPhone` columns. */
export function PhoneOnly({ children }: { children: ReactNode }) {
  return <Typography variant="body2" component="span" sx={{ display: { xs: 'block', md: 'none' }, color: 'text.secondary' }}>{children}</Typography>;
}

/** A signed difference in a table or next to a figure: green better, red worse. */
export function Delta({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) {
  return (
    <Typography component="span" sx={(theme) => ({ font: 'inherit', fontWeight: 700, color: tone === 'neutral' ? 'text.primary' : toneSwatch(theme, tone).ink })}>
      {children}
    </Typography>
  );
}
