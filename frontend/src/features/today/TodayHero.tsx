import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';

import { Metric, PowerProfileThumb, ReadinessGauge, StatusPill, Surface, useTokens, type PowerProfileSegment, type Tone } from '@/ui';

import { todayMessages } from './messages';
import { readinessBand, type ReadinessBand } from './todayState';

import type { TodayResponse } from './types';
import type { NavigateFunction } from 'react-router-dom';

const BAND_TONE: Record<ReadinessBand, Tone> = { good: 'success', moderate: 'warning', low: 'error' };

interface TodayHeroProps {
  data: TodayResponse;
  readinessScore?: number | null;
  /** Weeks since the last ride when it counts as a break (see `breakWeeks`). */
  breakWeeks: number | null;
  /** Power profile of the next workout; shown only when that workout is today. */
  nextProfile: PowerProfileSegment[];
  navigate: NavigateFunction;
}

/** Readiness gauge + the day's recommendation with its power profile and the primary action. */
export default function TodayHero({ data, readinessScore, breakWeeks, nextProfile, navigate }: TodayHeroProps) {
  const t = todayMessages.useT();
  const tokens = useTokens();
  const recommendation = data.recommendation;
  const band = readinessBand(readinessScore);
  const needsInput = recommendation?.decision === 'NEEDS_INPUT';
  const heading = needsInput ? t('decision.setAvailability')
    : recommendation?.decision === 'REST' ? t('decision.rest')
      : recommendation?.sessionType ?? t('decision.fillDataFirst');
  const workoutToday = data.nextTraining?.date === data.asOf ? data.nextTraining : null;
  const metrics = [
    recommendation?.durationMinutes != null
      ? { id: 'duration', label: t('decision.sessionDuration'), value: recommendation.durationMinutes, unit: 'min' } : null,
    recommendation?.targetTss != null
      ? { id: 'tss', label: t('decision.loadTarget'), value: Math.round(recommendation.targetTss), unit: 'TSS' } : null,
  ].filter(metric => metric !== null);

  return (
    <Surface padding="md">
      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: { xs: 2, sm: 3 }, alignItems: 'center' }}>
        <ReadinessGauge value={readinessScore ?? null} label={t('hero.readiness')} size={200}
          emptyLabel={breakWeeks != null ? t('hero.afterBreak') : t('hero.noScore')}>
          {band ? <StatusPill size="sm" variant="outline" tone={BAND_TONE[band]} label={t(`hero.band.${band}`)} /> : null}
        </ReadinessGauge>
        <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', sm: 'block' } }} />
        <Box sx={{ flex: 1, minWidth: 0, width: '100%' }}>
          <Typography variant="overline" sx={{ color: tokens.action.primaryInk, display: 'block' }}>{t('hero.eyebrow')}</Typography>
          <Typography component="h2" variant="h3" sx={{ ...tokens.type.display, overflowWrap: 'anywhere' }}>{heading}</Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary', mt: 0.75, maxWidth: 620 }}>
            {recommendation?.description ?? t('decision.description')}
          </Typography>
          {metrics.length > 0 ? (
            <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 3, mt: 2 }}>
              {metrics.map(metric => <Metric key={metric.id} variant="stat" label={metric.label} value={metric.value} unit={metric.unit} />)}
            </Stack>
          ) : null}
          {workoutToday && nextProfile.length > 0 ? (
            <Box sx={{ mt: 2 }}>
              <PowerProfileThumb segments={nextProfile} height={64} ariaLabel={t('hero.profileLabel', { name: workoutToday.plannedType })} />
            </Box>
          ) : null}
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, mt: 2.5 }}>
            {workoutToday ? (
              <Button variant="contained" startIcon={<PlayArrowIcon />} onClick={() => navigate(`/training/workouts/${workoutToday.id}`)}>
                {t('hero.startOnTrainer')}
              </Button>
            ) : null}
            <Button variant={workoutToday ? 'outlined' : 'contained'} endIcon={<ArrowForwardIcon />}
              onClick={() => navigate(needsInput ? '/training?tab=context' : '/training')}>
              {needsInput ? t('decision.setGoalAndAvailability') : t('decision.openPlan')}
            </Button>
          </Stack>
        </Box>
      </Stack>
    </Surface>
  );
}
