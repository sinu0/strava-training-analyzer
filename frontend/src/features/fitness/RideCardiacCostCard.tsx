import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import { Box, Stack, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { Metric, StatusPill, Widget, type Tone } from '@/ui';

import { fitnessMessages } from './messages';
import { useRideCardiacCost } from './useFitness';

const USUAL_BPM = 3;

function tone(value: number): Tone {
  if (value <= -USUAL_BPM) return 'success';
  return value >= USUAL_BPM ? 'warning' : 'info';
}

function signed(value: number) {
  return new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'exceptZero' }).format(value);
}

/** Cardiac cost and durability of one ride; renders nothing when the ride has no HR model result. */
export default function RideCardiacCostCard({ activityId }: { activityId: string }) {
  const t = fitnessMessages.useT();
  const cost = useRideCardiacCost(activityId);
  const data = cost.data;
  if (!data || data.residualBpm == null) return null;
  const value = data.residualBpm;
  const label = value <= -USUAL_BPM ? t('ride.cheaper') : value >= USUAL_BPM ? t('ride.costlier') : t('ride.usual');
  const bins = data.durability ?? [];
  return (
    <Widget title={t('ride.title')} subtitle={t('ride.explanation')} icon={<MonitorHeartOutlinedIcon />}
      action={<StatusPill tone={tone(value)} label={label} />}>
      <Metric label={t('ride.title')} value={t('ride.value', { value: signed(value) })} tone={tone(value)} />
      {bins.length > 1 ? (
        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle2">{t('ride.durability')}</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('ride.durabilityHint')}</Typography>
          <Stack direction="row" spacing={0.75} sx={{ mt: 1, flexWrap: 'wrap', rowGap: 0.75 }}>
            {bins.map(bin => (
              <StatusPill key={bin.fromKj} size="sm" tone={tone(bin.residualBpm ?? 0)}
                label={`${bin.toKj == null ? t('ride.binOpen', { from: bin.fromKj ?? 0 }) : t('ride.bin', { from: bin.fromKj ?? 0, to: bin.toKj })}: ${signed(bin.residualBpm ?? 0)} bpm · ${t('ride.minutes', { minutes: Math.round(bin.minutes ?? 0) })}`} />
            ))}
          </Stack>
        </Box>
      ) : null}
    </Widget>
  );
}
