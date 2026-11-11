import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import {
  Box,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Pagination,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import { lazy, Suspense } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import ActivityListCardV2 from '@/components/activity/ActivityListCardV2';
import PolishDateField from '@/components/common/PolishDateField';
import { getLocale } from '@/i18n';
import { EmptyState, ErrorState, LoadingState, Page, PageHeader, SegmentedTabs, StatusList, StatusRow, useTokens } from '@/ui';
import { getPolishPaginationAriaLabel } from '@/utils/accessibility';

import { historyMessages } from './messages';
import { useHistoryActivities } from './useHistory';

const RouteHeatmap = lazy(() => import('@/components/RouteHeatmap'));
type HistoryView = 'list' | 'calendar' | 'map';

function durationLabel(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
}

function dateBoundary(value: string | null, end = false) {
  if (!value) return undefined;
  return `${value}T${end ? '23:59:59' : '00:00:00'}Z`;
}

export default function HistoryPage() {
  const navigate = useNavigate();
  const t = historyMessages.useT();
  const tokens = useTokens();
  const distance = new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const [params, setParams] = useSearchParams();
  const rawView = params.get('view');
  const view: HistoryView = rawView === 'calendar' || rawView === 'map' ? rawView : 'list';
  const page = Math.max(0, Number(params.get('page') ?? 0));
  const sportType = params.get('sportType') ?? '';
  const query = params.get('q')?.trim() ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const activities = useHistoryActivities({
    page,
    size: view === 'calendar' ? 100 : 20,
    sportType: sportType || undefined,
    query: query || undefined,
    from: dateBoundary(from),
    to: dateBoundary(to, true),
  }, view !== 'map');

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  const content = () => {
    if (view === 'map') {
      return (
        <Suspense fallback={<LoadingState message={t('page.loadingMap')} />}>
          <RouteHeatmap />
        </Suspense>
      );
    }
    if (activities.isLoading) return <LoadingState message={t('page.loading')} />;
    if (activities.isError) return <ErrorState message={t('page.fetchError')} onRetry={() => void activities.refetch()} />;
    if (!activities.data?.items.length) return <EmptyState title={t('page.emptyTitle')} description={t('page.emptyDescription')} />;

    if (view === 'calendar') {
      const grouped = activities.data.items.reduce((result, item) => {
        const date = item.startedAt.slice(0, 10);
        const entries = result.get(date) ?? [];
        entries.push(item);
        result.set(date, entries);
        return result;
      }, new Map<string, typeof activities.data.items>());
      return (
        <Stack spacing={2.5}>
          {Array.from(grouped.entries()).map(([date, items]) => {
            const dayLabel = new Date(date).toLocaleDateString(getLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
            return (
              <Box key={date} component="section" aria-label={dayLabel}>
                <Typography variant="overline" component="h2" sx={{ color: 'text.secondary' }}>{dayLabel}</Typography>
                <StatusList>
                  {items.map(item => (
                    <StatusRow
                      key={item.id}
                      icon={<DirectionsBikeOutlinedIcon />}
                      label={item.name}
                      description={`${distance.format(item.distanceM / 1000)} km · ${durationLabel(item.movingTimeSec)}`}
                      to={`/activities/${item.id}`}
                    />
                  ))}
                </StatusList>
              </Box>
            );
          })}
        </Stack>
      );
    }

    return (
      <Stack spacing={2}>
        <Stack
          direction="row"
          sx={{
            justifyContent: "space-between",
            alignItems: "center",
            px: 0.5
          }}>
          <Typography variant="body2" sx={{
            color: "text.secondary"
          }}>
            {t('page.activitiesTotal', { count: activities.data.total })} · {t('page.summaryNote')}
          </Typography>
          <Typography variant="caption" sx={{
            color: "text.secondary"
          }}>{t('page.pageOf', { page: page + 1, total: activities.data.totalPages })}</Typography>
        </Stack>
        {activities.data.items.map((activity, index) => (
          <ActivityListCardV2
            key={activity.id}
            activity={activity}
            priority={index < 2}
            onOpen={activityId => navigate(`/activities/${activityId}`)}
          />
        ))}
        {activities.data.totalPages > 1 && (
          <Pagination
            count={activities.data.totalPages}
            page={page + 1}
            onChange={(_, value) => updateParam('page', String(value - 1))}
            getItemAriaLabel={getPolishPaginationAriaLabel}
            sx={{ alignSelf: 'center', pt: 2 }}
          />
        )}
      </Stack>
    );
  };

  return (
    <Page maxWidth={1320}>
      <PageHeader
        title={<Box component="span" sx={tokens.type.display}>{t('page.title')}</Box>}
        description={t('page.subtitle')}
      />
      <Stack spacing={2} sx={{ mb: 3 }}>
        <SegmentedTabs
          ariaLabel={t('page.presentationAriaLabel')}
          value={view}
          onChange={value => updateParam('view', value)}
          items={[
            { value: 'list', label: t('page.viewList'), icon: <ListAltOutlinedIcon /> },
            { value: 'calendar', label: t('page.viewCalendar'), icon: <CalendarMonthOutlinedIcon /> },
            { value: 'map', label: t('page.viewMap'), icon: <MapOutlinedIcon /> },
          ]}
        />
        {query ? (
          <Typography variant="body2" sx={{ fontWeight: tokens.type.weight.label }}>
            {t('page.resultsFor', { query })}
          </Typography>
        ) : null}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }} aria-label={t('page.viewAndFilters')} role="group">
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel id="sport-filter-label">{t('page.sport')}</InputLabel>
            <Select labelId="sport-filter-label" label={t('page.sport')} value={sportType} onChange={event => updateParam('sportType', event.target.value)}>
              <MenuItem value="">{t('page.sportAll')}</MenuItem>
              <MenuItem value="cycling">{t('page.sportCycling')}</MenuItem>
              <MenuItem value="virtual_ride">{t('page.sportVirtualRide')}</MenuItem>
            </Select>
          </FormControl>
          <PolishDateField size="small" label={t('page.from')} value={from} onChange={value => updateParam('from', value)} slotProps={{ inputLabel: { shrink: true } }} />
          <PolishDateField size="small" label={t('page.to')} value={to} onChange={value => updateParam('to', value)} slotProps={{ inputLabel: { shrink: true } }} />
          {(sportType || from || to) ? (
            <Button
              startIcon={<RestartAltOutlinedIcon />}
              onClick={() => setParams(view === 'list' ? {} : { view })}
              sx={{ ml: { sm: 'auto' } }}
            >
              {t('page.clearFilters')}
            </Button>
          ) : null}
        </Stack>
      </Stack>
      {content()}
    </Page>
  );
}
