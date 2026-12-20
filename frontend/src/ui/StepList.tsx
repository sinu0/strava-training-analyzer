import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import { Box, Typography, type SxProps, type Theme } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { useTokens } from './tokens';

import type { PowerZone } from './PowerProfileThumb';

export interface StepListItem {
  /** "Próg 1", "3× Interwały". */
  name: string;
  /** "10 min", "30 s / 30 s", "LAP". */
  duration: string;
  /** "266–280 W"; a step without a power target ("Dowolna") reads quieter. */
  target: string;
  /** Colours the bar; null for a step without a power target. */
  zone: PowerZone | null;
  state: 'done' | 'current' | 'upcoming';
}

export interface StepListProps {
  items: StepListItem[];
  ariaLabel: string;
  /** Layout only (max height, grid placement); the list scrolls when it overflows. */
  sx?: SxProps<Theme>;
}

/**
 * The workout plan of the player (mockup `workout-player` "Plan treningu"): one row per step with a zone bar, name and
 * duration, target on the right; the current step framed in the accent, finished steps checked in green.
 */
export default function StepList({ items, ariaLabel, sx }: StepListProps) {
  const tokens = useTokens();
  const accent = tokens.action.primary;
  return (
    // focusable so a long plan can be scrolled from the keyboard
    <Box component="ol" aria-label={ariaLabel} tabIndex={0}
      sx={[{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.75, overflowY: 'auto', '&:focus-visible': { outline: 'none', boxShadow: tokens.focusRing, borderRadius: `${tokens.radius.control}px` } }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {items.map((item, index) => {
        const current = item.state === 'current';
        const done = item.state === 'done';
        const bar = done ? tokens.tone.success.fill : item.zone ? tokens.chart.zone[item.zone] : tokens.chart.tick;
        const quiet = done || !item.zone;
        return (
          <Box component="li"
            // Steps are an ordered snapshot of the plan; their position is their identity.
            // eslint-disable-next-line react/no-array-index-key
            key={index}
            aria-current={current ? 'step' : undefined}
            sx={{
              display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr) auto', columnGap: 1, alignItems: 'center', minHeight: 46, py: 0.25, pr: 1.25,
              borderRadius: `${tokens.radius.control}px`, border: '1px solid', borderColor: current ? accent : 'transparent',
              background: current ? `linear-gradient(90deg, ${alpha(accent, 0.2)}, ${alpha(accent, 0.1)})` : 'transparent',
            }}>
            <Box aria-hidden sx={{ position: 'relative', alignSelf: 'stretch', display: 'flex', justifyContent: 'center', py: 0.5 }}>
              <Box sx={{ width: 4, borderRadius: 4, bgcolor: bar }} />
              {done ? (
                <CheckCircleOutlineRoundedIcon sx={{
                  position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: 28,
                  color: tokens.tone.success.fill, bgcolor: tokens.canvas, borderRadius: '50%',
                }} />
              ) : null}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body1" noWrap sx={{ fontWeight: tokens.type.weight.label, lineHeight: 1.3, color: done ? 'text.secondary' : 'text.primary' }}>
                {item.name}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', lineHeight: 1.3 }}>{item.duration}</Typography>
            </Box>
            <Typography variant="body1" sx={{
              whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', color: quiet ? 'text.secondary' : 'text.primary',
              fontWeight: item.zone ? tokens.type.weight.label : tokens.type.weight.regular,
            }}>
              {item.target}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
