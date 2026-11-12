import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { toneSwatch, useTokens, type Tone } from './tokens';

import type { ReactNode } from 'react';

export interface DataTableColumn {
  key: string;
  label: ReactNode;
  align?: 'left' | 'right';
  /** Bold figures (the column the comparison is about). */
  strong?: boolean;
}

export interface DataTableRow {
  id: string;
  cells: Record<string, ReactNode>;
  /** The current ride / the row the user is on: accent frame. */
  highlight?: boolean;
}

export interface DataTableProps {
  columns: DataTableColumn[];
  rows: DataTableRow[];
  ariaLabel: string;
}

/** Compact comparison table (sheet 2 "Porównanie przejazdów", "Segmenty"): hairline rows, one accent-framed row. */
export default function DataTable({ columns, rows, ariaLabel }: DataTableProps) {
  const tokens = useTokens();
  const accent = tokens.action.primary;
  const frame = `1px solid ${accent}`;
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Box component="table" aria-label={ariaLabel} sx={{
        width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontVariantNumeric: 'tabular-nums',
        '& th': { textAlign: 'left', fontSize: '0.75rem', fontWeight: tokens.type.weight.regular, color: 'text.primary', pb: 1, px: 0.75, whiteSpace: 'nowrap' },
        '& td': { px: 0.75, py: 0.75, fontSize: '0.8125rem', borderTop: `1px solid ${tokens.panel.divider}`, whiteSpace: 'nowrap' },
        '& tr[data-highlight] td': { bgcolor: alpha(accent, 0.07), borderTop: frame, borderBottom: frame },
        '& tr[data-highlight] td:first-of-type': { borderLeft: frame, borderRadius: '10px 0 0 10px' },
        '& tr[data-highlight] td:last-of-type': { borderRight: frame, borderRadius: '0 10px 10px 0' },
        '& tr[data-highlight] + tr td': { borderTop: 0 },
      }}>
        <thead>
          <tr>{columns.map((c) => <th key={c.key} scope="col" style={{ textAlign: c.align ?? 'left' }}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} data-highlight={row.highlight || undefined}>
              {columns.map((c) => (
                <Box component="td" key={c.key} sx={{ textAlign: c.align ?? 'left', fontWeight: c.strong ? tokens.type.weight.label : tokens.type.weight.regular }}>
                  {row.cells[c.key]}
                </Box>
              ))}
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
}

/** A signed difference in a table or next to a figure: green better, red worse. */
export function Delta({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) {
  return (
    <Typography component="span" sx={(theme) => ({ font: 'inherit', fontWeight: 700, color: tone === 'neutral' ? 'text.primary' : toneSwatch(theme, tone).ink })}>
      {children}
    </Typography>
  );
}
