import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import ItemError from '@/components/common/ItemError';
import SegmentComparisonVisual from '@/features/segments/components/SegmentComparisonVisual';
import SegmentProgressChart from '@/features/segments/components/SegmentProgressChart';
import SegmentRouteMap from '@/features/segments/components/SegmentRouteMap';
import { useSegment, useSegmentComparison } from '@/hooks/useSegments';
import { getLocale } from '@/i18n';
import { ErrorState, LoadingState, Page } from '@/ui';

import { segmentsMessages } from './messages';
import { buildSegmentDetailModel, toggleEffort } from './segmentDetailModel';
import SegmentDetailView from './SegmentDetailView';

/** Adapter of the segment detail: segment, efforts and the comparison in, `SegmentDetailView` props out (`buildSegmentDetailModel`). */
export default function SegmentDetailPage() {
  const t = segmentsMessages.useT();
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const detail = useSegment(id);
  const initialEffort = params.get('effort');
  const fromActivity = params.get('fromActivity');
  const [selection, setSelection] = useState<{ selected: string[]; reference?: string }>({ selected: [] });
  const { selected, reference } = selection;
  useEffect(() => {
    if (!detail.data || selected.length) return;
    const first = initialEffort && detail.data.efforts.some((effort) => effort.id === initialEffort)
      ? initialEffort : detail.data.efforts[0]?.id;
    if (first) setSelection({ selected: [first], reference: first });
  }, [detail.data, initialEffort, selected.length]);
  const comparison = useSegmentComparison(id, selected, reference);
  const data = detail.data;
  const model = useMemo(() => (data ? buildSegmentDetailModel({ detail: data, t, locale: getLocale() }) : null), [data, t]);

  if (detail.isLoading) return <LoadingState message={t('detail.loading')} />;
  if (!data || !model) {
    return <ItemError error={detail.error} missingTitle={t('detail.notFoundTitle')} backTo="/segments" backLabel={t('detail.backToList')} onRetry={() => void detail.refetch()} />;
  }
  const { segment, efforts } = data;

  return (
    <Page maxWidth={1200} breadcrumbs={[{ label: t('detail.breadcrumbCatalog'), href: '/segments' }, { label: segment.name }]}>
      <SegmentDetailView
        model={model}
        backLabel={fromActivity ? t('detail.backToActivity') : t('detail.backToCatalog')}
        onBack={() => navigate(fromActivity ? `/activities/${fromActivity}?tab=segments` : '/segments')}
        map={segment.routePolyline ? (
          <SegmentRouteMap routes={[{ id: segment.id, label: segment.name, polyline: segment.routePolyline }]} height={280}
            ariaLabel={t('detail.mapAriaLabel', { name: segment.name })} />
        ) : null}
        progress={<SegmentProgressChart efforts={efforts} height={170} />}
        comparison={comparison.isLoading ? <LoadingState message={t('detail.comparisonLoading')} />
          : comparison.isError ? <ErrorState message={t('detail.comparisonError')} onRetry={() => void comparison.refetch()} />
            : comparison.data ? <SegmentComparisonVisual comparison={comparison.data} /> : null}
        selected={selected}
        reference={reference}
        onToggle={(effortId) => setSelection((current) => toggleEffort(current.selected, current.reference, effortId))}
        onReference={(effortId) => setSelection((current) => ({ ...current, reference: effortId }))}
      />
    </Page>
  );
}
