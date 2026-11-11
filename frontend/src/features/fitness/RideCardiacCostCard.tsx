import { Box, Stack, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { Metric, SectionHeader, StatusList, StatusPill, StatusRow, type Tone } from '@/ui';

import { fitnessMessages } from './messages';
import { useRideCardiacCost } from './useFitness';

const USUAL_BPM = 3;

function tone(value: number): Tone {
  if (value <= -USUAL_BPM) return 'success';
  return value >= USUAL_BPM ? 'warning' : 'neutral';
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
    <Box component="section">
      <SectionHeader title={t('ride.title')} description={t('ride.explanation')} />
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', px: 1 }}>
        <Metric variant="stat" size="lg" label={t('ride.title')} value={t('ride.value', { value: signed(value) })} />
        <StatusPill tone={tone(value)} variant="outline" label={label} />
      </Stack>
      {bins.length > 1 ? (
        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle2" component="h3" sx={{ px: 1 }}>{t('ride.durability')}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', px: 1 }}>{t('ride.durabilityHint')}</Typography>
          <StatusList ariaLabel={t('ride.durability')}>
            {bins.map(bin => (
              <StatusRow
                key={bin.fromKj}
                label={bin.toKj == null ? t('ride.binOpen', { from: bin.fromKj ?? 0 }) : t('ride.bin', { from: bin.fromKj ?? 0, to: bin.toKj })}
                description={t('ride.minutes', { minutes: Math.round(bin.minutes ?? 0) })}
              >
                <StatusPill size="sm" variant="outline" tone={tone(bin.residualBpm ?? 0)} label={`${signed(bin.residualBpm ?? 0)} bpm`} />
              </StatusRow>
            ))}
          </StatusList>
        </Box>
      ) : null}
    </Box>
  );
}
