import { Box, Stack, Typography } from '@mui/material';

import { getAppThemeTokens } from '@/theme/theme';
import type { WorkoutExecution } from '@/types/training';
import { getZoneForPower } from '@/types/training';
import { ProgressTrack, StatusPill, Surface } from '@/ui';

import BigReadout from './BigReadout';
import { formatClock, formatDurationShort, stepLabel, stepTargetText } from './format';
import { cockpitMessages } from './messages';

/** Current step: name, countdown, target, progress and what comes next (step averages sit under the live numbers). */
export default function StepCard({ execution }: { execution: WorkoutExecution }) {
  const t = cockpitMessages.useT();
  const index = execution.currentStepIndex;
  const step = execution.stepsSnapshot[index];
  const next = execution.stepsSnapshot[index + 1];
  const target = stepTargetText(step, execution.ftpWatts, execution.intensityAdjustmentPct);
  const nextTarget = stepTargetText(next, execution.ftpWatts, execution.intensityAdjustmentPct);
  const durationMs = step?.durationSec != null && step.durationType !== 'LAP_BUTTON' && step.durationType !== 'OPEN' ? step.durationSec * 1000 : null;
  const progress = durationMs ? (execution.stepElapsedMs / durationMs) * 100 : 0;
  const avgPct = step?.powerPctFtpLow != null ? ((step.powerPctFtpLow + (step.powerPctFtpHigh ?? step.powerPctFtpLow)) / 2) : null;
  const zone = avgPct != null ? getZoneForPower(avgPct) : null;

  return (
    <Surface
      component="section"
      variant="accent"
      radius="hero"
      aria-label={t('stepCard.ariaLabel')}
      sx={{ borderLeftWidth: 4, borderLeftColor: 'primary.main' }}
    >
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <StatusPill size="sm" variant="outline" eyebrow label={t('stepCard.stepCount', { current: Math.min(index + 1, execution.stepsSnapshot.length), total: execution.stepsSnapshot.length })} />
        <StatusPill size="sm" variant="outline" tone={zone ? 'primary' : 'neutral'} label={zone ? `${zone} · ${target.pct}` : target.pct} />
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'end',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' },
          mt: 1.5,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h1" variant="h2" aria-live="polite" sx={(theme) => ({ ...getAppThemeTokens(theme).type.display, lineHeight: 1.05 })}>{stepLabel(step, index)}</Typography>
          <Typography variant="h5" component="p" sx={{ color: 'text.secondary', mt: 0.75, fontWeight: 500 }}>
            {formatDurationShort(step?.durationSec)} @ <Box component="span" sx={{ color: 'text.primary', fontWeight: 750 }}>{target.watts}</Box>{target.watts !== '—' ? ' W' : ''}
          </Typography>
        </Box>
        <BigReadout
          size="clock"
          align="right"
          labelPosition="below"
          label={durationMs ? t('stepCard.untilStepEnd') : t('stepCard.stepTime')}
          value={formatClock(durationMs ? durationMs - execution.stepElapsedMs : execution.stepElapsedMs)}
        />
      </Box>
      <Box sx={{ mt: 2 }}>
        <ProgressTrack
          size="md"
          value={progress}
          ariaLabel={t('stepCard.progressAria')}
          scale={[formatClock(execution.stepElapsedMs), durationMs ? formatClock(durationMs) : 'LAP']}
        />
      </Box>
      <Typography variant="body1" sx={{ color: 'text.secondary', mt: 2 }}>
        {t('stepCard.next', { label: `${stepLabel(next, index + 1)}${next ? ` · ${formatDurationShort(next.durationSec)}${nextTarget.watts !== '—' ? ` @ ${nextTarget.watts} W` : ''}` : ''}` })}
      </Typography>
      {step?.instructions ? <Typography variant="body1" sx={{ mt: 1, fontStyle: 'italic' }}>{step.instructions}</Typography> : null}
    </Surface>
  );
}
