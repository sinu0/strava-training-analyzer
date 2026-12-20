import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { Box, LinearProgress, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface PlayerStepProps {
  /** Step counter and zone chips (`StatusPill`s). */
  chips?: ReactNode;
  /** Step name — the page's h1, announced politely when it changes. */
  title: ReactNode;
  /** "10 min". */
  duration: ReactNode;
  /** "266–280" — emphasised after the duration. */
  target: ReactNode;
  /** "W", omitted when there is no target. */
  unit?: ReactNode;
  /** Distance-readable clock ("05:48"). */
  countdown: ReactNode;
  /** "do końca kroku" under the clock. */
  countdownLabel: ReactNode;
  /** 0–1 of the step. */
  progress: number;
  /** Names the bar for screen readers. */
  progressLabel: string;
  /** Captions under the bar: [elapsed, length]. */
  scale: [ReactNode, ReactNode];
  /** "Następny: Przerwa · 5 min @ 140–154 W". */
  next?: ReactNode;
  /** Quiet figure line opposite `next` (step averages). */
  aside?: ReactNode;
  /** Coaching note of the step, with an info icon. */
  note?: ReactNode;
  /** The step is about to end (3-2-1 countdown): a blinking warning ring, steady when motion is reduced. */
  flash?: boolean;
}

/**
 * The current step of the trainer cockpit (mockup `workout-player`): a panel lit from its accent left edge with the step
 * chips, the italic step name and target, a big countdown, an accent progress bar with its scale and what comes next.
 * Sized on the shorter screen side so it stays readable on a tablet 1–2 m away and on a phone.
 */
export default function PlayerStep({
  chips, title, duration, target, unit, countdown, countdownLabel, progress, progressLabel, scale, next, aside, note, flash = false,
}: PlayerStepProps) {
  const tokens = useTokens();
  const accent = tokens.action.primary;
  return (
    <Box sx={{
      position: 'relative', minWidth: 0, px: { xs: 2.5, md: 6.5 }, pt: { xs: 2.5, md: 3.5 }, pb: { xs: 2.5, md: 3 },
      background: `linear-gradient(100deg, ${alpha(accent, 0.13)} 0%, ${alpha(accent, 0.04)} 28%, transparent 55%), ${tokens.panel.bg}`,
      border: `1px solid ${tokens.panel.border}`, borderLeft: `6px solid ${accent}`, borderRadius: `${tokens.radius.hero - 8}px`,
      boxShadow: `-6px 0 28px -8px ${alpha(accent, 0.75)}, ${tokens.panel.shadow}`,
      ...(flash ? {
        outline: `4px solid ${tokens.tone.warning.fill}`, outlineOffset: 4,
        '@keyframes playerStepFlash': { '50%': { outlineColor: 'transparent' } },
        animation: 'playerStepFlash 1s steps(1) infinite',
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      } : {}),
    }}>
      {chips || note ? (
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          {chips}
          {note ? (
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', ml: { sm: 'auto' }, minWidth: 0 }}>
              <InfoOutlinedIcon aria-hidden sx={{ color: tokens.tone.info.fill, fontSize: tokens.icon.md }} />
              <Typography variant="body1" sx={{ color: 'text.primary' }}>{note}</Typography>
            </Stack>
          ) : null}
        </Stack>
      ) : null}
      <Box sx={{ display: 'grid', gap: { xs: 1.5, sm: 3 }, alignItems: 'end', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' }, mt: 1.5 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="display" component="h1" aria-live="polite" sx={{ lineHeight: 1.1, fontSize: 'clamp(2.25rem, 6.6vmin, 4.25rem)' }}>{title}</Typography>
          <Typography component="p" sx={{ mt: 1, color: 'text.secondary', fontSize: 'clamp(1.25rem, 3vmin, 1.875rem)', fontWeight: tokens.type.weight.regular, lineHeight: 1.2 }}>
            {duration} @ <Box component="strong" sx={{ color: 'text.primary', fontWeight: tokens.type.weight.display }}>{target}</Box>{unit ? <> {unit}</> : null}
          </Typography>
        </Box>
        <Box sx={{ textAlign: { sm: 'right' } }}>
          <Typography variant="hero" component="p" sx={{ fontSize: 'clamp(3.75rem, 10.6vmin, 7rem)', lineHeight: 0.95, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', pr: '0.06em' }}>
            {countdown}
          </Typography>
          <Typography component="p" sx={{ mt: 0.5, fontSize: '1.25rem', color: 'text.secondary', fontWeight: tokens.type.weight.regular }}>{countdownLabel}</Typography>
        </Box>
      </Box>
      <LinearProgress variant="determinate" value={Math.max(0, Math.min(1, progress)) * 100} aria-label={progressLabel} sx={{
        mt: 2.5, height: 14, borderRadius: `${tokens.radius.pill}px`, bgcolor: tokens.surfaceBorder,
        '& .MuiLinearProgress-bar': { borderRadius: `${tokens.radius.pill}px`, background: `linear-gradient(90deg, ${tokens.gauge.from}, ${tokens.gauge.mid})` },
      }} />
      <Stack direction="row" sx={{ justifyContent: 'space-between', mt: 1.25 }}>
        {scale.map((caption, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <Typography key={index} component="span" sx={{ fontSize: '1.25rem', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{caption}</Typography>
        ))}
      </Stack>
      {next || aside ? (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 0.5, sm: 2 }} sx={{ justifyContent: 'space-between', mt: 1.75 }}>
          {next ? <Typography component="p" sx={{ fontSize: '1.125rem', color: 'text.secondary' }}>{next}</Typography> : <span />}
          {aside ? <Typography component="p" sx={{ fontSize: '1.125rem', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{aside}</Typography> : null}
        </Stack>
      ) : null}
    </Box>
  );
}
