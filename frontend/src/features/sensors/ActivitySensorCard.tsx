import SensorsOutlinedIcon from '@mui/icons-material/SensorsOutlined';
import { MenuItem, Stack, TextField, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { StatusPill, Widget } from '@/ui';

import { sensorMessages } from './messages';
import { trustTone, type TrustKey, type VerdictKey } from './sensorFormat';
import { useActivitySensorQuality, useSetSensorOverride } from './useSensors';

import type { SensorKind, SensorStatus } from './types';

function formatNumber(value: number, digits: number) {
  return new Intl.NumberFormat(getLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
}

function SensorRow({ sensor, status, activityId }: { sensor: SensorKind; status?: SensorStatus; activityId: string }) {
  const t = sensorMessages.useT();
  const setOverride = useSetSensorOverride(activityId);
  if (!status) return null;
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}
      sx={{ py: 1, borderTop: '1px solid', borderColor: 'divider', alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
        <Typography variant="subtitle2" sx={{ minWidth: 72 }}>{t(`sensor.${sensor}`)}</Typography>
        <StatusPill size="sm" tone={trustTone(status.trust)} label={t(`trust.${status.trust}` as TrustKey)} />
        {status.streamVerdict ? <StatusPill size="sm" label={t(`verdict.${status.streamVerdict}` as VerdictKey)} /> : null}
        {status.flaggedShare != null && status.flaggedShare > 0 ? (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {t('activity.flagged', { share: formatNumber(status.flaggedShare * 100, 1) })}
          </Typography>
        ) : null}
      </Stack>
      <TextField
        select
        size="small"
        label={t('activity.override')}
        value={status.override ?? ''}
        disabled={setOverride.isPending}
        onChange={event => setOverride.mutate({ sensor, trust: event.target.value || undefined })}
        sx={{ minWidth: 170 }}
      >
        <MenuItem value="">{t('activity.overrideAuto')}</MenuItem>
        {(['TRUSTED', 'SUSPECT', 'UNTRUSTED'] as const).map(value => (
          <MenuItem key={value} value={value}>{t(`trust.${value}`)}</MenuItem>
        ))}
      </TextField>
    </Stack>
  );
}

/** Power / HR trust for one ride with the user's override (activity detail). */
export default function ActivitySensorCard({ activityId }: { activityId: string }) {
  const t = sensorMessages.useT();
  const quality = useActivitySensorQuality(activityId);
  const data = quality.data;
  if (!data) return null;
  return (
    <Widget title={t('activity.title')} icon={<SensorsOutlinedIcon />}
      action={data.calibration?.ratio != null ? (
        <StatusPill size="sm" tone={data.calibration.verdict === 'OUT_OF_BAND' ? 'warning' : 'success'}
          label={t('activity.calibration', { ratio: formatNumber(data.calibration.ratio, 2) })} />
      ) : undefined}>
      <SensorRow sensor="POWER" status={data.power} activityId={activityId} />
      <SensorRow sensor="HR" status={data.heartRate} activityId={activityId} />
    </Widget>
  );
}
