import FavoriteIcon from '@mui/icons-material/Favorite';
import LoopIcon from '@mui/icons-material/Loop';
import { Box, Stack, Typography } from '@mui/material';

import { localized } from '@/i18n';
import { StatusPill, type Tone } from '@/ui';

import BigReadout from './BigReadout';
import { cockpitMessages } from './messages';

import type { ErgTarget } from '../devices/ergController';
import type { Compliance, MetricsWindow, SessionMetrics } from '../devices/liveMetrics';
import type { LiveValues } from '../devices/trainerSession';

const COMPLIANCE_TONE: Record<Compliance, Tone> = { in: 'success', below: 'warning', above: 'error', unknown: 'neutral' };
const COMPLIANCE_LABEL: Record<Compliance, string> = localized({
  pl: { in: 'w celu', below: 'poniżej celu', above: 'powyżej celu', unknown: 'brak celu' },
  en: { in: 'on target', below: 'below target', above: 'above target', unknown: 'no target' },
});

function summary(avg: number | null, max: number | null) {
  return cockpitMessages.t('liveMetrics.avgMax', { avg: avg ?? '—', max: max ?? '—' });
}

interface LiveMetricClusterProps {
  live: LiveValues;
  step: MetricsWindow;
  session: SessionMetrics;
  target: ErgTarget | null;
  compliance: Compliance;
}

/** Cadence | power | heart rate — the three numbers read from the saddle, sized for 1–2 m. */
export default function LiveMetricCluster({ live, step, session, target, compliance }: LiveMetricClusterProps) {
  const t = cockpitMessages.useT();
  const powerTone = live.powerWatts == null ? undefined : compliance === 'in' || compliance === 'unknown' ? 'primary' : COMPLIANCE_TONE[compliance];
  return (
    <Box
      component="section"
      aria-label={t('liveMetrics.ariaLabel')}
      sx={{
        display: 'grid',
        alignItems: 'end',
        rowGap: 2,
        columnGap: { xs: 2, md: 4 },
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'minmax(0, 1fr) auto minmax(0, 1fr)' },
        gridTemplateAreas: { xs: '"power power" "cadence hr"', md: '"cadence power hr"' },
      }}
    >
      <Box sx={{ gridArea: 'cadence' }}>
        <BigReadout
          icon={<LoopIcon />}
          label={t('liveMetrics.cadence')}
          value={live.cadenceRpm ?? '—'}
          unit="rpm"
          hint={<Typography variant="body2">{t('liveMetrics.avg', { value: step.avgCadence ?? '—' })}</Typography>}
        />
      </Box>
      <Stack spacing={1} aria-live="off" sx={{ gridArea: 'power', alignItems: 'center', minWidth: 0 }}>
        <BigReadout size="hero" label={t('liveMetrics.power')} value={live.powerWatts ?? '—'} unit="W" tone={powerTone} />
        {target ? <StatusPill dot variant="outline" tone={COMPLIANCE_TONE[compliance]} label={t('liveMetrics.targetCompliance', { watts: target.watts, compliance: COMPLIANCE_LABEL[compliance] })} /> : null}
        <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center' }}>
          {t('liveMetrics.stepSummary', { summary: summary(step.avgPower, step.maxPower), np: session.normalizedPower ?? '—' })}
        </Typography>
      </Stack>
      <Box sx={{ gridArea: 'hr' }}>
        <BigReadout
          icon={<FavoriteIcon />}
          tone={live.heartRateBpm == null ? undefined : 'error'}
          label={t('liveMetrics.heartRate')}
          value={live.heartRateBpm ?? '—'}
          unit="bpm"
          hint={<Typography variant="body2">{summary(step.avgHeartRate, session.maxHeartRate)}</Typography>}
        />
      </Box>
    </Box>
  );
}
