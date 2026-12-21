import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { useTokens } from './tokens';

export interface LoadBar {
  value: number;
  /** Caption under the bar ("10 lis"). */
  label?: string;
  /** The bar the screen is about (this week): accent fill and a bold caption. */
  current?: boolean;
  /** The value is a lower bound (a ride without TSS counted 0): a dashed cap above the bar says "at least". */
  partial?: boolean;
}

export interface LoadBarsProps {
  bars: LoadBar[];
  /** Height of the tallest bar, px. */
  height?: number;
  /** neutral — quiet slate bars, the current one in the accent (week load); info — blue bars (daily TSS of a week). */
  tone?: 'neutral' | 'info';
  /** Names the values ("TSS w ostatnich 6 tygodniach: …"). */
  ariaLabel: string;
}

const PARTIAL_CAP = 10;

/** Column bars on a baseline (plan mockups: week load in the calendar header, daily TSS in a scenario week). Zero shows a stub. */
export default function LoadBars({ bars, height = 64, tone = 'neutral', ariaLabel }: LoadBarsProps) {
  const tokens = useTokens();
  const top = Math.max(...bars.map((bar) => bar.value), 0) || 1;
  const labelled = bars.some((bar) => bar.label);
  const anyPartial = bars.some((bar) => bar.partial);
  const fill = (bar: LoadBar) => {
    if (bar.current) return tokens.gradients.action;
    if (!bar.value) return tokens.trackBg;
    return tone === 'info' ? tokens.tone.info.fill : `linear-gradient(180deg, ${tokens.surfaceStrongBorder}, ${tokens.surfaceMuted})`;
  };
  return (
    <Box role="img" aria-label={ariaLabel} sx={{ display: 'grid', gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))`, columnGap: tone === 'info' ? 0.75 : 2.25 }}>
      {bars.map((bar, index) => (
        // bars have no identity beyond their position
        // eslint-disable-next-line react/no-array-index-key
        <Box key={index} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', minWidth: 0 }}>
          <Box sx={{ height, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', borderBottom: `1px solid ${tokens.panel.divider}` }}>
            {bar.partial ? (
              <Box data-partial sx={{ height: PARTIAL_CAP, flexShrink: 0, border: `1px dashed ${tokens.surfaceStrongBorder}`, borderBottom: 0, borderRadius: '6px 6px 0 0' }} />
            ) : null}
            <Box sx={{
              width: '100%', flexShrink: 0, height: bar.value ? Math.max(4, (bar.value / top) * (height - (anyPartial ? PARTIAL_CAP : 0))) : 3,
              borderRadius: tone === 'info' ? '2px 2px 0 0' : '6px 6px 0 0', background: fill(bar),
              boxShadow: bar.current ? `0 0 18px ${alpha(tokens.action.primary, 0.35)}` : 'none',
            }} />
          </Box>
          {labelled ? (
            <Typography aria-hidden variant="caption" noWrap sx={{
              mt: 1.25, textAlign: 'center', color: bar.current ? 'text.primary' : 'text.secondary',
              fontWeight: bar.current ? tokens.type.weight.display : tokens.type.weight.regular,
            }}>
              {bar.label}
            </Typography>
          ) : null}
        </Box>
      ))}
    </Box>
  );
}
