import BalanceOutlinedIcon from '@mui/icons-material/BalanceOutlined';
import { Stack } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import {
  CartesianGrid, Cell, ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis,
} from 'recharts';

import { getLocale } from '@/i18n';
import { ChartFrame, StatusPill, useChartVisuals } from '@/ui';
import { formatNumber } from '@/utils/formatters';

import { sensorMessages } from './messages';
import { useCalibration } from './useSensors';

const BAND = 0.08;

/** Measured / physics power ratio per ride over time, with the ±8% agreement band. */
export default function CalibrationChart() {
  const t = sensorMessages.useT();
  const theme = useTheme();
  const chart = useChartVisuals();
  const calibration = useCalibration();
  const locale = getLocale();
  const points = (calibration.data ?? [])
    .filter(point => point.ratio != null && point.date)
    .map(point => ({
      time: Date.parse(`${point.date}T12:00:00Z`),
      ratio: point.ratio as number,
      out: point.verdict === 'OUT_OF_BAND',
    }));
  const outOfBand = points.filter(point => point.out).length;
  const masses = (calibration.data ?? []).map(point => point.systemMassKg).filter((mass): mass is number => mass != null);
  const lastMass: number | undefined = masses[masses.length - 1];
  const latestMass = lastMass != null ? Math.round(lastMass) : null;
  const formatDate = (value: number) => new Date(value).toLocaleDateString(locale, { month: 'short', year: '2-digit' });

  return (
    <ChartFrame
      title={t('calibration.title')}
      subtitle={t('calibration.description')}
      icon={<BalanceOutlinedIcon />}
      loading={calibration.isLoading}
      error={calibration.isError ? t('activity.loadError') : null}
      onRetry={() => void calibration.refetch()}
      empty={points.length === 0}
      emptyTitle={t('calibration.empty')}
      action={points.length > 0 ? (
        <Stack direction="row" spacing={0.75}>
          {latestMass != null ? <StatusPill size="sm" label={t('calibration.mass', { mass: latestMass })} /> : null}
          <StatusPill size="sm" tone={outOfBand > 0 ? 'warning' : 'success'} label={t('calibration.outOfBand', { count: outOfBand })} />
        </Stack>
      ) : undefined}
    >
      <ResponsiveContainer width="100%" height={260}>
        <ScatterChart margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
          <CartesianGrid {...chart.grid} />
          <XAxis dataKey="time" type="number" domain={['dataMin', 'dataMax']} tickFormatter={formatDate} {...chart.axis} />
          <YAxis dataKey="ratio" type="number" domain={[0.6, 1.4]} width={44} tickFormatter={(value: number) => formatNumber(value)} {...chart.axis} />
          <ReferenceArea y1={1 - BAND} y2={1 + BAND} fill={theme.palette.success.main} fillOpacity={0.08} />
          <ReferenceLine y={1} stroke={theme.palette.divider} />
          <Tooltip
            {...chart.tooltip}
            labelFormatter={() => ''}
            formatter={(value, name) => (name === 'time'
              ? [new Date(Number(value)).toLocaleDateString(locale), '']
              : [formatNumber(Number(value), 2), t('calibration.ratio')])}
          />
          <Scatter data={points}>
            {points.map(point => (
              <Cell key={point.time} fill={point.out ? theme.palette.warning.main : theme.palette.primary.main} />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
