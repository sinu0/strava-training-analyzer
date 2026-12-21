import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import { Box, ButtonBase, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

import type { AppThemeTokens } from '@/theme/theme';

import { useTokens } from './tokens';


/** today — the current day; done — trained; planned — a session ahead; rest — recovery day; missed — planned, not done. */
export type CalendarDayState = 'today' | 'done' | 'planned' | 'rest' | 'missed' | 'none';

export interface CalendarDayProps {
  day: number | string;
  state: CalendarDayState;
  /** Full name for screen readers ("12 listopada, zaplanowany trening"). */
  ariaLabel: string;
  onClick?: () => void;
  selected?: boolean;
  /** tile — the sheet's day tile (number over a dot); cell — a month-grid cell (plan calendar): number, status bar, rest hatch. */
  variant?: 'tile' | 'cell';
  /** cell: today's number in the accent. */
  today?: boolean;
  /** cell: a day of the neighbouring month, number only and quiet. */
  outside?: boolean;
}

const stateColor = (tokens: AppThemeTokens, state: CalendarDayState) => ({
  today: tokens.action.primary, done: tokens.tone.success.fill, planned: tokens.tone.info.fill, rest: tokens.chart.tick,
  missed: tokens.tone.error.fill, none: 'transparent',
}[state]);

/** Rest day: four slanted strokes (plan calendar "////"). */
function Hatch({ width = 26 }: { width?: number }) {
  const tokens = useTokens();
  return (
    <Box component="svg" aria-hidden viewBox="0 0 26 8" sx={{ width, height: (width / 26) * 8, display: 'block', flexShrink: 0 }}>
      {[0, 6, 12, 18].map((x) => <line key={x} x1={x + 1} y1={7} x2={x + 6} y2={1} stroke={tokens.chart.tick} strokeWidth={1.6} strokeLinecap="round" />)}
    </Box>
  );
}

/** The day's state as a mark for lists (plan week): a coloured dot, or the rest hatch. */
export function DayStateMark({ state }: { state: CalendarDayState }) {
  const tokens = useTokens();
  if (state === 'rest') return <Hatch width={22} />;
  return <Box component="span" aria-hidden sx={{ display: 'block', width: 8, height: 8, flexShrink: 0, borderRadius: '50%', bgcolor: stateColor(tokens, state) }} />;
}

/** One plan-calendar day (sheet 2 "Kalendarz – stany dni"): the tile (number over a status dot) or the month-grid cell. */
export default function CalendarDay({ day, state, ariaLabel, onClick, selected = false, variant = 'tile', today = false, outside = false }: CalendarDayProps) {
  const tokens = useTokens();
  const accent = tokens.action.primary;
  const color = stateColor(tokens, state);
  const ringed = (variant === 'tile' && state === 'today') || selected;
  const cell = variant === 'cell';
  const sx = cell ? {
    width: '100%', minHeight: 58, display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', gap: 1.25,
    px: 1.25, pt: 1, pb: 1.25, textAlign: 'left', borderRadius: '6px', background: outside ? 'transparent' : tokens.panel.inset,
    border: `${selected ? 1.5 : 1}px solid ${selected ? accent : tokens.panel.insetBorder}`,
    boxShadow: selected ? `0 0 16px ${alpha(accent, 0.3)}` : 'none', color: 'text.primary', transition: tokens.transition,
  } as const : {
    width: 52, height: 58, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.25,
    borderRadius: `${tokens.radius.inset}px`, background: tokens.panel.inset,
    border: `${ringed ? 2 : 1}px solid ${ringed ? accent : tokens.panel.insetBorder}`,
    boxShadow: ringed ? `0 0 14px ${alpha(accent, 0.35)}` : 'none', color: 'text.primary', transition: tokens.transition,
  } as const;
  const content = cell ? (
    <>
      <Box component="span" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography component="span" variant="body2" sx={{
          fontWeight: outside ? tokens.type.weight.regular : tokens.type.weight.label,
          color: today ? tokens.action.primaryInk : outside ? 'text.secondary' : 'text.primary',
        }}>
          {day}
        </Typography>
        {state === 'done' && selected ? <CheckRoundedIcon aria-hidden sx={{ fontSize: tokens.icon.sm, color: 'text.secondary' }} /> : null}
      </Box>
      {state === 'rest' ? <Hatch /> : null}
      {state === 'done' || state === 'planned' || state === 'missed' ? (
        <Box component="span" aria-hidden sx={{ display: 'block', width: selected ? '100%' : '72%', height: 5, borderRadius: `${tokens.radius.pill}px`, bgcolor: color, boxShadow: `0 0 8px ${alpha(color, 0.35)}` }} />
      ) : null}
    </>
  ) : (
    <>
      <Typography component="span" variant="body2" sx={{ fontWeight: tokens.type.weight.label }}>{day}</Typography>
      <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />
    </>
  );
  return onClick
    ? <ButtonBase aria-label={cell ? ariaLabel : `${day}, ${ariaLabel}`} aria-pressed={selected} onClick={onClick} sx={{ ...sx, '&:hover': { borderColor: ringed ? accent : tokens.surfaceStrongBorder }, '&.Mui-focusVisible': { boxShadow: tokens.focusRing } }}>{content}</ButtonBase>
    : <Box role="img" aria-label={ariaLabel} sx={sx}>{content}</Box>;
}
