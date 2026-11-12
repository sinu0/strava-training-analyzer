import { Box, ButtonBase, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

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
}

/** One plan-calendar cell (sheet 2 "Kalendarz – stany dni"): the day number over a status dot. */
export default function CalendarDay({ day, state, ariaLabel, onClick, selected = false }: CalendarDayProps) {
  const tokens = useTokens();
  const accent = tokens.action.primary;
  const dot = { today: accent, done: tokens.tone.success.fill, planned: tokens.tone.info.fill, rest: tokens.chart.tick, missed: tokens.tone.error.fill, none: 'transparent' }[state];
  const ringed = state === 'today' || selected;
  const sx = {
    width: 52, height: 58, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.25,
    borderRadius: `${tokens.radius.inset}px`, background: tokens.panel.inset,
    border: `${ringed ? 2 : 1}px solid ${ringed ? accent : tokens.panel.insetBorder}`,
    boxShadow: ringed ? `0 0 14px ${alpha(accent, 0.35)}` : 'none', color: 'text.primary', transition: tokens.transition,
  } as const;
  const content = (
    <>
      <Typography component="span" variant="body2" sx={{ fontWeight: tokens.type.weight.label }}>{day}</Typography>
      <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: dot }} />
    </>
  );
  return onClick
    ? <ButtonBase aria-label={ariaLabel} aria-pressed={selected} onClick={onClick} sx={{ ...sx, '&:hover': { borderColor: ringed ? accent : tokens.surfaceStrongBorder }, '&.Mui-focusVisible': { boxShadow: tokens.focusRing } }}>{content}</ButtonBase>
    : <Box role="img" aria-label={ariaLabel} sx={sx}>{content}</Box>;
}
