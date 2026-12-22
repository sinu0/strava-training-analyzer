import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded';
import BarChartRoundedIcon from '@mui/icons-material/BarChartRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import ShowChartRoundedIcon from '@mui/icons-material/ShowChartRounded';
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded';
import TerrainOutlinedIcon from '@mui/icons-material/TerrainOutlined';
import TrackChangesRoundedIcon from '@mui/icons-material/TrackChangesRounded';
import { Box, Divider, Stack, Typography } from '@mui/material';

import { CompareChart, DataTable, Delta, EmptyState, EmptyValue, LoadingState, Panel, PhoneOnly, StatusPill } from '@/ui';

import { durationLabel, type AnalysisCompareModel, type DifferenceKey } from './analysisModel';
import { analysisPageMessages } from './messages';

import type { SvgIconComponent } from '@mui/icons-material';

export interface AnalysisCompareViewProps {
  model: AnalysisCompareModel;
  /** Load or power of a period still on its way: that panel shows a spinner. */
  loading?: { load?: boolean; power?: boolean };
}

const ROW_ICON: Record<DifferenceKey, SvgIconComponent> = {
  ctl: BarChartRoundedIcon, atl: ShowChartRoundedIcon, time: AccessTimeRoundedIcon, distance: StraightenRoundedIcon,
  elevation: TerrainOutlinedIcon, activities: DirectionsBikeOutlinedIcon,
};

/** Period A vs period B (mockup `analysis-compare.webp`): load of both periods, key differences, power curves, key durations, takeaways. Props only. */
export default function AnalysisCompareView({ model, loading = {} }: AnalysisCompareViewProps) {
  const t = analysisPageMessages.useT();
  const missing = <EmptyValue label={t('noEffort')} />;
  const status = (busy: boolean | undefined, empty: boolean, title: string, description: string) =>
    (busy ? <LoadingState message={t('loadingView')} /> : empty ? <EmptyState title={title} description={description} /> : undefined);

  return (
    <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', xl: 'minmax(0, 15fr) minmax(0, 8fr)' } }}>
      <CompareChart
        title={t('compareLoadTitle')} icon={<LayersOutlinedIcon />} ariaLabel={t('compareLoadAria')} height={222}
        data={model.load?.points ?? []} xKey="day" xTicks={model.load?.ticks ?? []}
        series={[
          { key: 'ctlA', label: t('legendCtlA'), period: 'a' }, { key: 'atlA', label: t('legendAtlA'), period: 'a', weight: 'thin' },
          { key: 'ctlB', label: t('legendCtlB'), period: 'b' }, { key: 'atlB', label: t('legendAtlB'), period: 'b', weight: 'thin' },
        ]}
        status={status(loading.load, !model.load, t('noLoadTitle'), t('noLoadDescription'))}
      />
      <Panel title={t('keyDifferences')} icon={<TrackChangesRoundedIcon />} iconTone="primary">
        <DataTable hideHeader ariaLabel={t('keyDifferences')}
          columns={[{ key: 'metric', label: t('columnMetric') }, { key: 'values', label: t('columnValues') }, { key: 'change', label: t('columnChange'), align: 'right', hideOnPhone: true }]}
          rows={model.differences.map((row) => {
            const Icon = ROW_ICON[row.key];
            return {
              id: row.key,
              cells: {
                metric: <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}><Icon fontSize="small" color="action" /><span>{row.label}</span></Stack>,
                values: row.a == null || row.b == null ? missing : <>{row.a} → <strong>{row.b}</strong>{row.change ? <PhoneOnly>{row.change.label}</PhoneOnly> : null}</>,
                change: row.change ? <StatusPill size="sm" variant="outline" tone={row.change.tone} label={row.change.label} />
                  : <EmptyValue label={t('noComparableBase')} />,
              },
            };
          })} />
      </Panel>
      <CompareChart
        title={t('comparePowerTitle')} description={t('comparePowerSubtitle')} icon={<BoltRoundedIcon />} ariaLabel={t('comparePowerAria')} height={212}
        data={model.power?.points ?? []} xKey="seconds" xScale="log" xTicks={model.power?.ticks ?? []} formatX={durationLabel} yUnit="W" yFromZero
        legend="footer"
        series={[{ key: 'a', label: model.power?.legendA ?? '', period: 'a' }, { key: 'b', label: model.power?.legendB ?? '', period: 'b' }]}
        callout={model.power?.callout ? { label: t('powerCallout'), a: model.power.callout.a, b: model.power.callout.b, unit: 'W', change: model.power.callout.change.label, tone: model.power.callout.change.tone } : undefined}
        status={status(loading.power, !model.power, t('noPowerCurveTitle'), t('noPowerCurveDescription'))}
      />
      <Panel title={t('keyTimesTitle')}>
        <DataTable ariaLabel={t('keyTimesTitle')}
          columns={[
            { key: 'duration', label: t('columnDuration') }, { key: 'a', label: t('columnA') }, { key: 'b', label: t('columnB'), strong: true },
            { key: 'difference', label: t('columnDifference') },
          ]}
          rows={model.durations.map((row) => ({
            id: String(row.seconds),
            highlight: row.highlight,
            cells: {
              duration: row.label,
              a: row.a ?? missing,
              b: row.b ?? missing,
              difference: row.change ? <Delta tone={row.change.tone}>{row.change.label}</Delta> : missing,
            },
          }))} />
      </Panel>
      {model.conclusions.length ? (
        <Panel sx={{ gridColumn: '1 / -1', py: 1.5 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={{ xs: 2, md: 4 }} sx={{ alignItems: { md: 'center' } }}>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center', minWidth: 170, px: { md: 2 } }}>
              <TrackChangesRoundedIcon color="primary" fontSize="large" />
              <Typography variant="h3" component="h2">{t('conclusionsTitle')}</Typography>
            </Stack>
            <Divider orientation="vertical" flexItem />
            <Stack component="ul" spacing={0.75} sx={{ m: 0, p: 0, listStyle: 'none' }}>
              {model.conclusions.map((item) => (
                <Stack component="li" key={item.key} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                  {item.tone === 'success' ? <CheckCircleOutlineRoundedIcon fontSize="small" color="success" /> : <InfoOutlinedIcon fontSize="small" color="action" />}
                  <Typography variant="body1">{item.text}</Typography>
                </Stack>
              ))}
            </Stack>
          </Stack>
        </Panel>
      ) : null}
    </Box>
  );
}
