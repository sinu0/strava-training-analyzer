import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import { Box, Button, Stack, Typography } from '@mui/material';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { getLocale } from '@/i18n';
import { DataTable, EmptyValue, LegendStat, Metric, PageHeader, Panel, PhoneOnly, StatusPill, useChartVisuals, useTokens } from '@/ui';
import { formatDateTime, formatDay } from '@/utils/formatters';

import { matchedRidesPageMessages } from './messages';

import type { MatchedRidesModel } from './matchedRidesModel';

export interface MatchedRidesViewProps {
  model: MatchedRidesModel;
  onBack: () => void;
}

const CHANGE_LABEL = { previous: 'vsPrevious', average: 'vsAverage', record: 'vsRecord' } as const;

/** Every ride of one route (history-list look): header, latest ride vs previous / average / record + best–average–slowest, speed trend, ride table. Props only. */
export default function MatchedRidesView({ model, onBack }: MatchedRidesViewProps) {
  const t = matchedRidesPageMessages.useT();
  const tokens = useTokens();
  const visuals = useChartVisuals();
  const locale = getLocale();
  const empty = <EmptyValue label={t('noValue')} />;
  const speed = (value: number) => value.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const { latest } = model;
  const columns = [
    { key: 'activity', label: t('colActivity') },
    { key: 'time', label: t('colMovingTime'), hideOnPhone: true },
    { key: 'power', label: t('colPower'), hideOnPhone: true },
    { key: 'hr', label: t('colHeartRate'), hideOnPhone: true },
    { key: 'effort', label: t('colRelativeEffort'), hideOnPhone: true },
    { key: 'match', label: t('colMatch'), hideOnPhone: true },
    { key: 'speed', label: t('colSpeed'), strong: true },
  ];
  return (
    <Stack spacing={3}>
      <Box data-section="header">
        <PageHeader title={t('pageTitle')} description={t('pageSubtitle', { count: model.rideCount, version: model.version })}
          actions={<Button startIcon={<ArrowBackRoundedIcon />} onClick={onBack}>{t('back')}</Button>} />
      </Box>
      <Box data-section="summary">
        <Panel variant="hero" sx={{ pt: 2.5 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 2.5, md: 4 }, alignItems: 'center' }}>
            {latest ? (
              <Box sx={{ flex: '1 1 360px', minWidth: 0 }}>
                <Typography variant="eyebrow" component="p">{t('latestRide')}</Typography>
                <Typography variant="displaySmall" component="h2" sx={{ mt: 0.5 }}>{latest.name}</Typography>
                {latest.record ? (
                  <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>{t('newRecord', { change: latest.record })}</Typography>
                ) : (
                  <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, mt: 1 }}>
                    {latest.changes.map((c) => (
                      <StatusPill key={c.key} size="sm" variant="outline" tone={c.better ? 'success' : 'neutral'} label={t(CHANGE_LABEL[c.key], { change: c.change })} />
                    ))}
                  </Stack>
                )}
              </Box>
            ) : null}
            <Stack direction="row" useFlexGap sx={{ gap: { xs: 3, md: 4 }, flexWrap: 'wrap' }}>
              <Metric variant="stat" size="lg" label={t('metricBest')} value={model.best ?? empty} unit={model.best ? 'km/h' : undefined} tone="primary" />
              <Metric variant="stat" size="lg" label={t('metricAverage')} value={model.average ?? empty} unit={model.average ? 'km/h' : undefined} />
              <Metric variant="stat" size="lg" label={t('metricSlowest')} value={model.slowest ?? empty} unit={model.slowest ? 'km/h' : undefined} />
            </Stack>
          </Box>
        </Panel>
      </Box>
      <Box data-section="trend">
        <Panel title={t('progressTitle')} icon={<ShowChartIcon />} iconTone="primary">
          <Stack direction="row" spacing={3} sx={{ justifyContent: { sm: 'flex-end' }, mt: { sm: -5 } }}>
            <LegendStat label={t('seriesRide')} value={latest?.speed ?? empty} unit="km/h" color={tokens.chart.tick} />
            <LegendStat label={t('seriesSmoothedTrend')} value={latest?.smoothed ?? empty} unit="km/h" color={tokens.chart.primary} />
          </Stack>
          <Box role="img" sx={{ height: { xs: 240, md: 300 }, mt: 1 }} aria-label={t('chartAriaLabel')}>
            <ResponsiveContainer>
              <LineChart data={model.chart.points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid {...visuals.grid} />
                <XAxis {...visuals.axis} dataKey="startedAt" minTickGap={24} tickFormatter={(value) => formatDay(String(value))} />
                <YAxis {...visuals.axis} width={44} domain={model.chart.domain} allowDataOverflow tickFormatter={(value) => speed(Number(value))} />
                <Tooltip {...visuals.tooltip} labelFormatter={(value) => formatDateTime(String(value))} />
                <Line dataKey="averageSpeedKmh" name={t('seriesRide')} stroke={tokens.chart.tick} strokeWidth={1.5} dot={{ r: 2.5, fill: tokens.chart.tick }} isAnimationActive={false} />
                <Line dataKey="smoothedSpeedKmh" name={t('seriesSmoothedTrend')} stroke={tokens.chart.primary} strokeWidth={3} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </Box>
        </Panel>
      </Box>
      <Box data-section="rides">
        <Panel title={t('ridesTitle')} description={t('reverseDirectionNote')} sx={{ px: { xs: 1, md: 2 }, pt: 2 }}>
          <DataTable size="lg" ariaLabel={t('tableAriaLabel')} columns={columns} rows={model.rows.map((row, index) => ({
            id: row.id,
            to: row.to,
            highlight: index === 0,
            cells: {
              activity: (
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="displaySmall" component="span" sx={{ display: 'block' }}>{row.name}</Typography>
                  <Typography variant="body2" component="span">{row.date}</Typography>
                  <PhoneOnly>{[row.time, row.power, row.hr, `${t('colMatch')} ${row.match}%`].filter(Boolean).join(' · ')}</PhoneOnly>
                </Box>
              ),
              time: row.time,
              power: row.power ?? empty,
              hr: row.hr ?? empty,
              effort: row.effort ?? empty,
              match: `${row.match}%`,
              speed: row.speed ? `${row.speed} km/h` : empty,
            },
          }))} />
        </Panel>
      </Box>
    </Stack>
  );
}
