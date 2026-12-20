import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import { segmentsMessages } from '@/features/segments/messages';
import { useBackfillStatus, useSegments, useSetSegmentFavorite, useStartBackfill } from '@/hooks/useSegments';
import { getLocale } from '@/i18n';
import { EmptyState, ErrorState, LoadingState, Page } from '@/ui';
import { describeBackfillStatus, isBackfillBusy } from '@/utils/backfillStatus';

import { readSegmentParams, toSegmentFilters, toSegmentRows } from './segmentsModel';
import SegmentsView, { type SegmentJob } from './SegmentsView';

/** Adapter of the segments catalogue: URL params, `/v2/segments` and the backfill jobs in, `SegmentsView` props out (`toSegmentRows`). */
export default function SegmentsPage() {
  const t = segmentsMessages.useT();
  const [params, setParams] = useSearchParams();
  const state = readSegmentParams(params);
  const segments = useSegments(toSegmentFilters(state));
  const backfill = useBackfillStatus('segments');
  const routeBackfill = useBackfillStatus('routes');
  const startBackfill = useStartBackfill();
  const favoriteMutation = useSetSegmentFavorite();
  const locale = getLocale();
  const rows = useMemo(() => toSegmentRows(segments.data?.items ?? [], locale), [segments.data, locale]);
  const segmentsJob = backfill.data?.status !== 'COMPLETED' ? backfill.data : undefined;
  const routesJob = routeBackfill.data?.status !== 'COMPLETED' ? routeBackfill.data : undefined;

  const update = (key: string, value?: string) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key); else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  const jobs: SegmentJob[] = [];
  if (segmentsJob) jobs.push({
    key: 'segments', primary: true,
    label: t('list.segmentsBackfillTitle', { status: describeBackfillStatus(segmentsJob) }),
    description: t('list.progressCapability', { processed: segmentsJob.processed, total: segmentsJob.total, capability: segmentsJob.capability }),
    disabled: isBackfillBusy(segmentsJob.status) || startBackfill.isPending,
    onRun: () => startBackfill.mutate('segments'),
  });
  if (routesJob) jobs.push({
    key: 'routes', primary: false,
    label: t('list.routesBackfillTitle', { status: describeBackfillStatus(routesJob) }),
    description: t('list.progressLocal', { processed: routesJob.processed, total: routesJob.total }),
    disabled: isBackfillBusy(routesJob.status) || startBackfill.isPending,
    onRun: () => startBackfill.mutate('routes'),
  });

  let body: React.ReactNode = null;
  if (segments.isLoading) body = <LoadingState message={t('list.loading')} />;
  else if (segments.isError) body = <ErrorState message={t('list.loadError')} onRetry={() => void segments.refetch()} />;
  else if (!segments.data?.items.length) body = <EmptyState title={t('list.emptyTitle')} description={t('list.emptyDescription')} />;

  const totalPages = segments.data?.totalPages ?? 0;
  return (
    <Page maxWidth={1200}>
      <SegmentsView
        filters={state}
        onFilterChange={(key, value) => update(key, value === 'all' ? undefined : value)}
        total={segments.data?.total}
        jobs={jobs}
        rows={body === null ? rows : null}
        body={body}
        onToggleFavorite={(row) => favoriteMutation.mutate({ id: row.id, favorite: !row.favorite })}
        pagination={totalPages > 1 ? { page: state.page + 1, count: totalPages, onChange: (value) => update('page', String(value - 1)) } : undefined}
      />
    </Page>
  );
}
