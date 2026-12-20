import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import FormatListBulletedRoundedIcon from '@mui/icons-material/FormatListBulletedRounded';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import { Box, Stack, Typography } from '@mui/material';
import { lazy, Suspense, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import PolishDateField from '@/components/common/PolishDateField';
import { getLocale } from '@/i18n';
import { EmptyState, ErrorState, FilterSelect, LoadingState, Page, StatusList, StatusRow, ToggleGroup } from '@/ui';
import { getPolishPaginationAriaLabel } from '@/utils/accessibility';
import { localDate, parseLocalDate } from '@/utils/localDate';

import { presetRange, rangePreset, toHistoryRows, type RangePreset } from './historyModel';
import HistoryView from './HistoryView';
import { historyMessages } from './messages';
import { useHistoryActivities } from './useHistory';

const RouteHeatmap = lazy(() => import('@/features/history/map/RouteHeatmap'));
type HistoryView = 'list' | 'calendar' | 'map';
const PAGE_SIZES = ['10', '20', '50'];

function dateBoundary(value: string | null, end = false) {
  if (!value) return undefined;
  return `${value}T${end ? '23:59:59' : '00:00:00'}Z`;
}

/** Adapter of the history screen: URL params and `/v2/activities` in, `HistoryView` props out (`toHistoryRows`). */
export default function HistoryPage() {
  const t = historyMessages.useT();
  const [params, setParams] = useSearchParams();
  const rawView = params.get('view');
  const view: HistoryView = rawView === 'calendar' || rawView === 'map' ? rawView : 'list';
  const page = Math.max(0, Number(params.get('page') ?? 0));
  const size = PAGE_SIZES.includes(params.get('size') ?? '') ? Number(params.get('size')) : 20;
  const sportType = params.get('sportType') ?? '';
  const query = params.get('q')?.trim() ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const today = localDate();
  const preset = rangePreset(from, to, today);
  const activities = useHistoryActivities({
    page, size: view === 'calendar' ? 100 : size, sportType: sportType || undefined, query: query || undefined,
    from: dateBoundary(from), to: dateBoundary(to, true),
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
          options={[{ value: '', label: t('page.sportCyclingAll') }, { value: 'cycling', label: t('page.sportCycling') }, { value: 'virtual_ride', label: t('page.sportVirtualRide') }]} />
      </Box>
      <Box sx={{ width: { xs: '100%', sm: 340 } }}>
        <FilterSelect label={t('page.range')} ariaLabel={t('page.range')} icon={<EventNoteOutlinedIcon />} value={preset}
          onChange={(value) => { if (value !== 'custom') update(presetRange(value as Exclude<RangePreset, 'custom'>, today)); else update({ from: from || today, to: to || today }); }}
          options={[
            { value: 'all', label: t('page.rangeAll') }, { value: '30', label: t('page.range30') }, { value: '42', label: t('page.range42') },
            { value: 'year', label: t('page.rangeYear') }, { value: 'custom', label: from && to && preset === 'custom' ? `${from} – ${to}` : t('page.rangeCustom') },
          ]} />
      </Box>
      {preset === 'custom' ? (
        <Stack direction="row" spacing={1.5}>
          <PolishDateField size="small" label={t('page.from')} value={from} onChange={(value) => update({ from: value })} slotProps={{ inputLabel: { shrink: true } }} />
          <PolishDateField size="small" label={t('page.to')} value={to} onChange={(value) => update({ to: value })} slotProps={{ inputLabel: { shrink: true } }} />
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
  } else if (!activities.data?.items.length) {
    body = <EmptyState title={t('page.emptyTitle')} description={t('page.emptyDescription')} />;
  } else if (view === 'calendar') {
    const grouped = new Map<string, typeof rows>();
    for (const [index, item] of activities.data.items.entries()) {
      const date = item.startedAt.slice(0, 10);
      grouped.set(date, [...(grouped.get(date) ?? []), rows[index]!]);
    }
    body = (
      <Stack spacing={2.5}>
        {[...grouped.entries()].map(([date, items]) => {
          const dayLabel = parseLocalDate(date).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
          return (
            <Box key={date} component="section" aria-label={dayLabel}>
              <Typography variant="eyebrow" component="h2">{dayLabel}</Typography>
              <StatusList>
                {items.map((row) => <StatusRow key={row.id} icon={<DirectionsBikeOutlinedIcon />} label={row.name} description={`${row.distance} · ${row.time}`} to={row.to} />)}
              </StatusList>
            </Box>
          );
        })}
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
        filters={filters}
        total={data && view !== 'map' ? { label: t('page.found'), value: String(data.total) } : undefined}
        views={views}
        rows={list ? rows : null}
        body={body}
        pagination={list && data ? {
          summary: t('page.results', { from: data.page * data.size + 1, to: data.page * data.size + data.items.length, total: data.total }),
          page: page + 1,
          count: Math.max(1, data.totalPages),
          onChange: (value) => update({ page: String(value - 1) }),
          ariaLabel: getPolishPaginationAriaLabel,
          perPage: (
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
