import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import StarBorderRoundedIcon from '@mui/icons-material/StarBorderRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { Box, Button, FormControl, FormControlLabel, IconButton, InputAdornment, InputLabel, Link, MenuItem, Pagination, Select, Stack, Switch, TextField, Typography } from '@mui/material';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';

import { segmentsMessages } from '@/features/segments/messages';
import { useBackfillStatus, useSegments, useSetSegmentFavorite, useStartBackfill } from '@/hooks/useSegments';
import { getLocale } from '@/i18n';
import { EmptyState, EmptyValue, ErrorState, LoadingState, Page, StatusList, StatusRow } from '@/ui';
import { describeBackfillStatus, isBackfillBusy } from '@/utils/backfillStatus';

function duration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function SegmentsPage() {
  const t = segmentsMessages.useT();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const favorite = params.get('favorite') === 'true';
  const distance = params.get('distance') ?? 'all';
  const climbs = params.get('climbs') === 'true';
  const sort = params.get('sort') ?? 'recent';
  const page = Math.max(0, Number(params.get('page') ?? 0));
  const segments = useSegments({
    q: query || undefined,
    favorite: favorite || undefined,
    minDistanceM: distance === 'medium' ? 1000 : distance === 'long' ? 5000 : undefined,
    maxDistanceM: distance === 'short' ? 1000 : distance === 'medium' ? 5000 : undefined,
    minAverageGrade: climbs ? 3 : undefined,
    sort,
    page,
    size: 30,
  });
  const backfill = useBackfillStatus('segments');
  const routeBackfill = useBackfillStatus('routes');
  const startBackfill = useStartBackfill();
  const favoriteMutation = useSetSegmentFavorite();
  const segmentsJob = backfill.data?.status !== 'COMPLETED' ? backfill.data : undefined;
  const routesJob = routeBackfill.data?.status !== 'COMPLETED' ? routeBackfill.data : undefined;
  const update = (key: string, value?: string) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key); else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  return (
    <Page maxWidth={1200} title={t('list.title')} subtitle={t('list.subtitle')}>
      <Box sx={{ mb: 2.5 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{
          alignItems: { md: 'center' }
        }}>
          <TextField fullWidth label={t('list.searchLabel')} value={query} onChange={event => update('q', event.target.value)}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon /></InputAdornment> } }} />
          <FormControl sx={{ minWidth: 190, flexShrink: 0 }}><InputLabel id="segment-sort-label">{t('list.sortLabel')}</InputLabel>
            <Select labelId="segment-sort-label" label={t('list.sortLabel')} value={sort} onChange={event => update('sort', event.target.value)}>
              <MenuItem value="recent">{t('list.sortOptions.recent')}</MenuItem><MenuItem value="attempts">{t('list.sortOptions.attempts')}</MenuItem>
              <MenuItem value="distance">{t('list.sortOptions.distance')}</MenuItem><MenuItem value="best">{t('list.sortOptions.best')}</MenuItem><MenuItem value="name">{t('list.sortOptions.name')}</MenuItem>
            </Select>
          </FormControl>
          <FormControl sx={{ minWidth: 175, flexShrink: 0 }}><InputLabel id="segment-distance-label">{t('list.distanceLabel')}</InputLabel>
            <Select labelId="segment-distance-label" label={t('list.distanceLabel')} value={distance} onChange={event => update('distance', event.target.value === 'all' ? undefined : event.target.value)}>
              <MenuItem value="all">{t('list.distanceOptions.all')}</MenuItem><MenuItem value="short">{t('list.distanceOptions.short')}</MenuItem>
              <MenuItem value="medium">{t('list.distanceOptions.medium')}</MenuItem><MenuItem value="long">{t('list.distanceOptions.long')}</MenuItem>
            </Select>
          </FormControl>
          <FormControlLabel control={<Switch checked={favorite} onChange={event => update('favorite', event.target.checked ? 'true' : undefined)} />} label={t('list.favoriteOnly')} sx={{ whiteSpace: 'nowrap', flexShrink: 0 }} />
          <FormControlLabel control={<Switch checked={climbs} onChange={event => update('climbs', event.target.checked ? 'true' : undefined)} />} label={t('list.climbsOnly')} sx={{ whiteSpace: 'nowrap', flexShrink: 0 }} />
        </Stack>
      </Box>

      {(segmentsJob || routesJob) ? (
        <Box sx={{ mb: 2.5 }}>
          <StatusList>
            {segmentsJob ? (
              <StatusRow
                label={t('list.segmentsBackfillTitle', { status: describeBackfillStatus(segmentsJob) })}
                description={t('list.progressCapability', { processed: segmentsJob.processed, total: segmentsJob.total, capability: segmentsJob.capability })}
              >
                <Button variant="contained" disabled={isBackfillBusy(segmentsJob.status) || startBackfill.isPending} onClick={() => startBackfill.mutate('segments')}>{t('list.runResume')}</Button>
              </StatusRow>
            ) : null}
            {routesJob ? (
              <StatusRow
                label={t('list.routesBackfillTitle', { status: describeBackfillStatus(routesJob) })}
                description={t('list.progressLocal', { processed: routesJob.processed, total: routesJob.total })}
              >
                <Button variant="outlined" disabled={isBackfillBusy(routesJob.status) || startBackfill.isPending} onClick={() => startBackfill.mutate('routes')}>{t('list.runResume')}</Button>
              </StatusRow>
            ) : null}
          </StatusList>
        </Box>
      ) : null}

      {!!segments.isLoading && <LoadingState message={t('list.loading')} />}
      {!!segments.isError && <ErrorState message={t('list.loadError')} onRetry={() => void segments.refetch()} />}
      {segments.data?.items.length === 0 && <EmptyState title={t('list.emptyTitle')} description={t('list.emptyDescription')} />}
      {segments.data?.items.length ? (
        <StatusList ariaLabel={t('list.title')}>
          {segments.data.items.map(segment => (
            <StatusRow
              key={segment.id}
              label={<Link component={RouterLink} to={`/segments/${segment.id}`} color="inherit" underline="hover">{segment.name}</Link>}
              description={[
                segment.city,
                t('list.attempts', { count: segment.effortCount }),
                segment.distanceM != null ? `${(segment.distanceM / 1000).toLocaleString(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} km` : null,
                segment.averageGrade != null ? `${segment.averageGrade.toLocaleString(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%` : null,
              ].filter(Boolean).join(' · ')}
            >
              {segment.bestElapsedTimeSec != null
                ? <Typography variant="h6" component="span" title={t('list.metricBest')}>{duration(segment.bestElapsedTimeSec)}</Typography>
                : <EmptyValue label={t('list.metricBest')} />}
              <IconButton sx={{ ml: 1 }} aria-label={segment.localFavorite ? t('list.removeFavorite', { name: segment.name }) : t('list.addFavorite', { name: segment.name })} onClick={() => favoriteMutation.mutate({ id: segment.id, favorite: !segment.localFavorite })}>
                {segment.localFavorite ? <StarRoundedIcon color="primary" /> : <StarBorderRoundedIcon />}
              </IconButton>
            </StatusRow>
          ))}
        </StatusList>
      ) : null}
      {(segments.data?.totalPages ?? 0) > 1 && <Pagination sx={{ mt: 3, display: 'flex', justifyContent: 'center' }} page={page + 1} count={segments.data?.totalPages ?? 1} onChange={(_, value) => update('page', String(value - 1))} />}
    </Page>
  );
}
