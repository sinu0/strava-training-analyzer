import { Box, MenuItem, TextField } from '@mui/material';

import { getLocale } from '@/i18n';
import { Panel, StatusList, StatusPill, StatusRow } from '@/ui';

import { sensorMessages } from './messages';
import { isUnchecked, trustTone, type TrustKey, type VerdictKey } from './sensorFormat';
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
    <StatusRow
      label={t(`sensor.${sensor}`)}
      description={(
        <Box component="span" sx={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75, mt: 0.5 }}>
          {isUnchecked(status)
            ? <StatusPill size="sm" variant="outline" tone="neutral" label={t('verdict.NOT_CHECKED')} />
            : <StatusPill size="sm" variant="outline" tone={trustTone(status.trust)} label={t(`trust.${status.trust}` as TrustKey)} />}
          {status.streamVerdict ? <StatusPill size="sm" variant="outline" label={t(`verdict.${status.streamVerdict}` as VerdictKey)} /> : null}
          {status.flaggedShare != null && status.flaggedShare > 0 ? (
            <span>{t('activity.flagged', { share: formatNumber(status.flaggedShare * 100, 1) })}</span>
          ) : null}
        </Box>
      )}
    >
      <TextField
        select
        size="small"
        label={t('activity.override')}
        value={status.override ?? ''}
        disabled={setOverride.isPending}
        onChange={event => setOverride.mutate({ sensor, trust: event.target.value || undefined })}
        sx={{ width: { xs: 140, sm: 170 } }}
      >
        <MenuItem value="">{t('activity.overrideAuto')}</MenuItem>
        {(['TRUSTED', 'SUSPECT', 'UNTRUSTED'] as const).map(value => (
          <MenuItem key={value} value={value}>{t(`trust.${value}`)}</MenuItem>
        ))}
      </TextField>
    </StatusRow>
  );
}

/** Power / HR trust for one ride with the user's override (activity detail). */
export default function ActivitySensorCard({ activityId }: { activityId: string }) {
  const t = sensorMessages.useT();
  const quality = useActivitySensorQuality(activityId);
  const data = quality.data;
  if (!data) return null;
  return (
    <Panel
      title={t('activity.title')}
      action={data.calibration?.ratio != null ? (
        <StatusPill size="sm" variant="outline" tone={data.calibration.verdict === 'OUT_OF_BAND' ? 'warning' : 'neutral'}
          label={t('activity.calibration', { ratio: formatNumber(data.calibration.ratio, 2) })} />
      ) : undefined}
    >
      <StatusList ariaLabel={t('activity.title')}>
        <SensorRow sensor="POWER" status={data.power} activityId={activityId} />
        <SensorRow sensor="HR" status={data.heartRate} activityId={activityId} />
      </StatusList>
    </Panel>
  );
}
