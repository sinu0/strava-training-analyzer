import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import ItemError from '@/components/common/ItemError';
import { useMatchedRideGroup } from '@/hooks/useMatchedRides';
import { getLocale } from '@/i18n';
import { LoadingState, Page } from '@/ui';

import { buildMatchedRidesModel } from './matchedRidesModel';
import MatchedRidesView from './MatchedRidesView';
import { matchedRidesPageMessages } from './messages';

/** Adapter of the matched rides screen: `/v2/matched-rides/{id}` in, `MatchedRidesView` props out (`buildMatchedRidesModel`). */
export default function MatchedRidesPage() {
  const { routeGroupId } = useParams<{ routeGroupId: string }>();
  const navigate = useNavigate();
  const t = matchedRidesPageMessages.useT();
  const query = useMatchedRideGroup(routeGroupId);
  const locale = getLocale();
  const model = useMemo(() => (query.data ? buildMatchedRidesModel(query.data, locale) : null), [query.data, locale]);
  if (query.isLoading) return <LoadingState message={t('loading')} />;
  if (!model) return <ItemError error={query.error} missingTitle={t('notFoundTitle')} backTo="/activities" backLabel={t('backToList')} onRetry={() => void query.refetch()} />;
  return (
    <Page maxWidth={1200}>
      <MatchedRidesView model={model} onBack={() => navigate(-1)} />
    </Page>
  );
}
