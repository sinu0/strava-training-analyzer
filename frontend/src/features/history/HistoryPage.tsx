import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import FormatListBulletedRoundedIcon from '@mui/icons-material/FormatListBulletedRounded';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import { Box, Stack, Typography } from '@mui/material';
import { lazy, Suspense, useMemo } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';

import PolishDateField from '@/components/common/PolishDateField';
import { getLocale } from '@/i18n';
import { EmptyState, ErrorState, FilterSelect, LoadingState, Page, StatusList, StatusRow, ToggleGroup } from '@/ui';
import { getPolishPaginationAriaLabel } from '@/utils/accessibility';
import { dayBoundary, formatDate } from '@/utils/formatters';
import { dayParam, localDate } from '@/utils/localDate';

import { groupRowsByDay, presetRange, rangePreset, toHistoryRows, type RangePreset } from './historyModel';
import HistoryView from './HistoryView';
import { historyMessages } from './messages';
import { useHistoryActivities } from './useHistory';

const RouteHeatmap = lazy(() => import('@/features/history/map/RouteHeatmap'));
type HistoryView = 'list' | 'calendar' | 'map';
const PAGE_SIZES = ['10', '20', '50'];

/** Adapter of the history screen: URL params and `/v2/activities` in, `HistoryView` props out (`toHistoryRows`). */
export default function HistoryPage() {
  const t = historyMessages.useT();
  const [params, setParams] = useSearchParams();
  const rawView = params.get('view');
  const view: HistoryView = rawView === 'calendar' || rawView === 'map' ? rawView : 'list';
  const page = Math.max(0, Math.trunc(Number(params.get('page'))) || 0);
  const size = PAGE_SIZES.includes(params.get('size') ?? '') ? Number(params.get('size')) : 20;
  const query = params.get('q')?.trim() ?? '';
  // a search from the top bar looks through everything, the plain list shows rides
  const sportType = params.get('sportType') ?? (query ? 'all' : 'rides');
  const from = dayParam(params, 'from') ?? '';
  const to = dayParam(params, 'to') ?? '';
  const today = localDate();
  const preset = rangePreset(from, to, today);
  const activities = useHistoryActivities({
    page, size: view === 'calendar' ? 100 : size, sportType: sportType === 'all' ? undefined : sportType, query: query || undefined,
    from: dayBoundary(from), to: dayBoundary(to, true),
  }, view !== 'map');
  const locale = getLocale();
  const rows = useMemo(() => (activities.data ? toHistoryRows(activities.data.items, locale, t('page.virtualRide')) : []), [activities.data, locale, t]);

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) { if (value) next.set(key, value); else next.delete(key); }
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const filters = (
    <>
      <Box sx={{ width: { xs: '100%', sm: 340 } }}>
        <FilterSelect label={t('page.sport')} ariaLabel={t('page.sport')} icon={<DirectionsBikeOutlinedIcon />} value={sportType}
          onChange={(value) => update({ sportType: value })}
          options={[
            { value: 'rides', label: t('page.sportCyclingAll') }, { value: 'cycling', label: t('page.sportCycling') }, { value: 'virtual_ride', label: t('page.sportVirtualRide') },
            { value: 'strength', label: t('page.sportStrength') }, { value: 'running', label: t('page.sportRunning') }, { value: 'all', label: t('page.sportAll') },
          ]} />
      </Box>
      <Box sx={{ width: { xs: '100%', sm: 340 } }}>
        <FilterSelect label={t('page.range')} ariaLabel={t('page.range')} icon={<EventNoteOutlinedIcon />} value={preset}
          onChange={(value) => { if (value !== 'custom') update(presetRange(value as Exclude<RangePreset, 'custom'>, today)); else update({ from: from || today, to: to || today }); }}
          options={[
            { value: 'all', label: t('page.rangeAll') }, { value: '30', label: t('page.range30') }, { value: '42', label: t('page.range42') },
            { value: 'year', label: t('page.rangeYear') }, { value: 'custom', label: from && to && preset === 'custom' ? `${formatDate(from)} – ${formatDate(to)}` : t('page.rangeCustom') },
          ]} />
      </Box>
      {preset === 'custom' ? (
        <Stack direction="row" spacing={1.5}>
          <PolishDateField size="small" label={t('page.from')} value={from} onChange={(value) => update({ from: value })} slotProps={{ inputLabel: { shrink: true } }} />
          <PolishDateField size="small" label={t('page.to')} value={to} notBefore={from} onChange={(value) => update({ to: value })} slotProps={{ inputLabel: { shrink: true } }} />
        </Stack>
      ) : null}
    </>
  );

  const views = (
    <ToggleGroup variant="segmented" ariaLabel={t('page.presentationAriaLabel')} value={view} onChange={(value) => update({ view: value === 'list' ? '' : value })}
      items={[
        { value: 'list', label: t('page.viewList'), icon: <FormatListBulletedRoundedIcon /> },
        { value: 'calendar', label: t('page.viewCalendar'), icon: <CalendarMonthOutlinedIcon /> },
        { value: 'map', label: t('page.viewMap'), icon: <MapOutlinedIcon /> },
      ]} />
  );

  let body: React.ReactNode = null;
  if (view === 'map') {
    body = <Suspense fallback={<LoadingState message={t('page.loadingMap')} />}><RouteHeatmap /></Suspense>;
  } else if (activities.isLoading) {
    body = <LoadingState message={t('page.loading')} />;
  } else if (activities.isError) {
    body = <ErrorState message={t('page.fetchError')} onRetry={() => void activities.refetch()} />;
  } else if (activities.data && !activities.data.items.length && activities.data.totalPages > 0 && page >= activities.data.totalPages) {
    // past the last page (its only ride was deleted, an old link): show the last one, not "no rides"
    const last = new URLSearchParams(params);
    last.set('page', String(activities.data.totalPages - 1));
    body = <Navigate replace to={{ search: last.toString() }} />;
  } else if (!activities.data?.items.length) {
    body = <EmptyState title={t('page.emptyTitle')} description={t('page.emptyDescription')} />;
  } else if (view === 'calendar') {
    body = (
      <Stack spacing={2.5}>
        {groupRowsByDay(activities.data.items, rows, locale).map(({ date, label, rows: items }) => (
          <Box key={date} component="section" aria-label={label}>
            <Typography variant="eyebrow" component="h2">{label}</Typography>
            <StatusList>
              {items.map((row) => <StatusRow key={row.id} icon={<DirectionsBikeOutlinedIcon />} label={row.name} description={`${row.distance} · ${row.time}`} to={row.to} />)}
            </StatusList>
          </Box>
        ))}
      </Stack>
    );
  }

  const data = activities.data;
  const list = view === 'list' && body === null;
  return (
    <Page maxWidth={1480}>
      <HistoryView
        title={t('page.title')}
        subtitle={query ? t('page.resultsFor', { query }) : t('page.subtitle')}
        // the map draws every outdoor activity ever, so a sport or date filter there would only mislead
        filters={view === 'map' ? null : filters}
        total={data && view !== 'map' ? { label: t('page.found'), value: String(data.total) } : undefined}
        views={views}
        rows={list ? rows : null}
        body={body}
        // a calendar of 100 rides needs paging too: older ones were out of reach
        pagination={data?.items.length && !activities.isError && (view === 'calendar' || list) ? {
          summary: t('page.results', { from: data.page * data.size + 1, to: data.page * data.size + data.items.length, total: data.total }),
          page: page + 1,
          count: Math.max(1, data.totalPages),
          onChange: (value) => { update({ page: String(value - 1) }); window.scrollTo({ top: 0 }); },
          ariaLabel: getPolishPaginationAriaLabel,
          perPage: view === 'calendar' ? null : (
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Typography variant="body1">{t('page.perPage')}</Typography>
              <Box sx={{ width: 96 }}>
                <FilterSelect ariaLabel={t('page.perPage')} value={String(size)} onChange={(value) => update({ size: value })} options={PAGE_SIZES.map((value) => ({ value, label: value }))} />
              </Box>
            </Stack>
          ),
        } : undefined}
      />
    </Page>
  );
}
