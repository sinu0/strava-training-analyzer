import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import { Box, Button, Checkbox, FormControlLabel, Grid, Link, Radio, Stack, Typography } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import SegmentComparisonVisual from '@/components/segments/SegmentComparisonVisual';
import SegmentProgressChart from '@/components/segments/SegmentProgressChart';
import SegmentRankTrophy from '@/components/segments/SegmentRankTrophy';
import SegmentRouteMap from '@/components/segments/SegmentRouteMap';
import { segmentsMessages } from '@/features/segments/messages';
import { useSegment, useSegmentComparison } from '@/hooks/useSegments';
import { getLocale } from '@/i18n';
import {
  EmptyState, EmptyValue, ErrorState, LoadingState, Metric, Page, SectionHeader, StatusList, StatusPill, StatusRow, Surface,
  Widget,
} from '@/ui';

function duration(seconds?: number | null) { return seconds == null ? null : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; }

/** Text label that is only announced on phones, so the row keeps room for the numbers. */
const phoneHiddenLabel = {
  position: { xs: 'absolute', sm: 'static' }, width: { xs: '1px', sm: 'auto' }, height: { xs: '1px', sm: 'auto' },
  overflow: 'hidden', clip: { xs: 'rect(0 0 0 0)', sm: 'auto' }, whiteSpace: 'nowrap',
} as const;

export default function SegmentDetailPage() {
  const t = segmentsMessages.useT();
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const detail = useSegment(id);
  const initialEffort = params.get('effort');
  const fromActivity = params.get('fromActivity');
  const [selected, setSelected] = useState<string[]>([]);
  const [reference, setReference] = useState<string>();
  useEffect(() => {
    if (!detail.data || selected.length) return;
    const first = initialEffort && detail.data.efforts.some(effort => effort.id === initialEffort)
      ? initialEffort : detail.data.efforts[0]?.id;
    if (first) { setSelected([first]); setReference(first); }
  }, [detail.data, initialEffort, selected.length]);
  const comparison = useSegmentComparison(id, selected, reference);
  const backPath = fromActivity ? `/activities/${fromActivity}?tab=segments` : '/segments';
  const toggle = (effortId: string) => {
    setSelected(current => {
      if (current.includes(effortId)) {
        const next = current.filter(idValue => idValue !== effortId);
        if (reference === effortId) setReference(next[0]);
        return next;
      }
      return current.length < 3 ? [...current, effortId] : current;
    });
  };
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  if (detail.isLoading) return <LoadingState message={t('detail.loading')} />;
  if (detail.isError || !detail.data) return <ErrorState title={t('detail.notFoundTitle')} message={t('detail.notFoundMessage')} />;
  const { segment, efforts } = detail.data;
  const noData = <EmptyValue label={t('detail.noValue')} />;
  const keyNumbers: Array<{ label: string; value: string | null; unit?: string; primary?: boolean }> = [
    { label: t('detail.metricDistance'), value: segment.distanceM != null ? (segment.distanceM / 1000).toLocaleString(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : null, unit: 'km' },
    { label: t('detail.metricBestTime'), value: duration(segment.bestElapsedTimeSec), primary: true },
    { label: t('detail.metricOwnAttempts'), value: String(segment.effortCount) },
    { label: t('detail.metricAvgGrade'), value: segment.averageGrade != null ? segment.averageGrade.toLocaleString(getLocale(), { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : null, unit: '%' },
    { label: t('detail.metricElevationDiff'), value: segment.elevationHighM != null && segment.elevationLowM != null ? String(Math.round(segment.elevationHighM - segment.elevationLowM)) : null, unit: 'm' },
  ];
  const hasProgress = efforts.some(effort => effort.elapsedTimeSec != null);
  return (
    <Page maxWidth={1200} breadcrumbs={[{ label: t('detail.breadcrumbCatalog'), href: '/segments' }, { label: segment.name }]}
      title={segment.name}
      subtitle={[segment.city, segment.country].filter(Boolean).join(' · ') || t('detail.defaultSubtitle')}
      actions={<Button startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate(backPath)}>{fromActivity ? t('detail.backToActivity') : t('detail.backToCatalog')}</Button>}
    >
      {!detail.data.personalBestConfirmed && (
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>{t('detail.backfillWarning')}</Typography>
      )}
      <Surface variant="accent" padding="none" sx={{ mb: 3 }}>
        <Grid container spacing={2} sx={{ p: { xs: 2, md: 2.5 } }}>
          {keyNumbers.map(({ label, value, unit, primary }) => (
            <Grid key={label} size={{ xs: 6, sm: 4, md: 'grow' }}>
              <Metric variant="stat" size="lg" label={label} value={value ?? noData} unit={value != null ? unit : undefined}
                tone={primary && value != null ? 'primary' : undefined} />
            </Grid>
          ))}
        </Grid>
      </Surface>
      {(segment.routePolyline || hasProgress) ? (
        <Grid container spacing={3} sx={{ mb: 4 }}>
          {segment.routePolyline ? (
            <Grid size={{ xs: 12, md: hasProgress ? 7 : 12 }}>
              <Surface padding="none" sx={{ overflow: 'hidden' }}>
                <SegmentRouteMap routes={[{ id: segment.id, label: segment.name, polyline: segment.routePolyline }]} height={280} ariaLabel={t('detail.mapAriaLabel', { name: segment.name })} />
              </Surface>
            </Grid>
          ) : null}
          {hasProgress ? (
            <Grid size={{ xs: 12, md: segment.routePolyline ? 5 : 12 }}>
              <Widget title={t('detail.progressTitle')} subtitle={t('detail.progressSubtitle')} icon={<ShowChartIcon />}>
                <SegmentProgressChart efforts={efforts} height={170} />
              </Widget>
            </Grid>
          ) : null}
        </Grid>
      ) : null}

      <Box component="section" sx={{ mb: 4 }}>
        <SectionHeader title={t('detail.comparisonTitle')} description={t('detail.comparisonHint')}
          action={<StatusPill size="sm" variant="outline" label={`${selected.length}/3`} />} />
        {!!comparison.isLoading && <LoadingState message={t('detail.comparisonLoading')} />}
        {!!comparison.isError && <ErrorState message={t('detail.comparisonError')} onRetry={() => void comparison.refetch()} />}
        {!!comparison.data && <SegmentComparisonVisual comparison={comparison.data} />}
      </Box>

      <Box component="section">
        <SectionHeader title={t('detail.historyTitle')} />
        {efforts.length === 0 ? <EmptyState title={t('detail.emptyEfforts')} /> : (
          <StatusList ariaLabel={t('detail.historyTitle')}>
            {efforts.map(effort => {
              const date = new Date(effort.startedAt).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' });
              return (
                <StatusRow
                  key={effort.id}
                  label={<Link component={RouterLink} to={`/activities/${effort.activityId}?tab=segments`} color="inherit" underline="hover">{date}</Link>}
                  description={[
                    effort.activityName,
                    effort.averagePowerW != null ? `${effort.averagePowerW} W` : null,
                    effort.averageHeartrate != null ? `${effort.averageHeartrate} bpm` : null,
                    effort.averageCadence != null ? `${effort.averageCadence} rpm` : null,
                  ].filter(Boolean).join(' · ')}
                >
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <SegmentRankTrophy rank={effort.personalRank} />
                    <Typography variant="h6" component="span" sx={{ minWidth: 52, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {duration(effort.elapsedTimeSec) ?? noData}
                    </Typography>
                    <FormControlLabel sx={{ mr: 0, ml: 1 }}
                      control={<Checkbox checked={selectedSet.has(effort.id)} disabled={!selectedSet.has(effort.id) && selected.length >= 3} onChange={() => toggle(effort.id)} />}
                      label={<Box component="span" sx={phoneHiddenLabel}>{t('detail.compareLabel')}</Box>} />
                    <FormControlLabel sx={{ mr: 0 }}
                      control={<Radio checked={reference === effort.id} disabled={!selectedSet.has(effort.id)} onChange={() => setReference(effort.id)} />}
                      label={<Box component="span" sx={phoneHiddenLabel}>{t('detail.referenceLabel')}</Box>} />
                  </Stack>
                </StatusRow>
              );
            })}
          </StatusList>
        )}
      </Box>
    </Page>
  );
}
