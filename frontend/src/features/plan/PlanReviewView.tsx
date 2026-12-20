import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import { Box, Divider, Stack, Typography } from '@mui/material';

import { trainingMessages } from '@/features/plan/dialogs/messages';
import { useI18n } from '@/i18n';
import { EmptyValue, ErrorState, LoadingState, Metric, PageHeader, Panel, StatusList, StatusRow } from '@/ui';

import { planMessages } from './messages';

import type { ReviewModel } from './contextModel';

export interface PlanReviewViewProps {
  /** Null while loading or on error. */
  model: ReviewModel | null;
  status: 'loading' | 'error' | 'ready';
  onRetry: () => void;
}

/** Plan → Weekly review: the recommendation with four key numbers, then the reasons as a divided list. Props only. */
export default function PlanReviewView({ model, status, onRetry }: PlanReviewViewProps) {
  const t = planMessages.useT();
  const tt = trainingMessages.useT();
  const { t: common } = useI18n();
  if (status === 'loading') return <LoadingState message={tt('weeklyReviewPanel.loading')} />;
  if (status === 'error' || !model) return <ErrorState message={tt('weeklyReviewPanel.error')} onRetry={onRetry} />;
  const noData = <EmptyValue label={common('common.noData')} />;
  return (
    <Stack spacing={3}>
      <PageHeader variant="ruled" eyebrow={t('pageEyebrow')} title={t('tabs.review')} />
      <Box data-section="verdict">
        <Panel variant="hero" title={tt('weeklyReviewPanel.title', { from: model.from, to: model.to })} icon={<FactCheckOutlinedIcon />}>
          <Typography variant="body1" sx={{ maxWidth: 760, pt: 0.5 }}>{model.recommendation}</Typography>
          <Stack direction="row" useFlexGap divider={<Divider orientation="vertical" flexItem />} sx={{ flexWrap: 'wrap', columnGap: { xs: 3, sm: 5 }, rowGap: 2, mt: 3 }}>
            <Metric variant="stat" size="lg" label={tt('weeklyReviewPanel.sessionsMetric')} value={model.sessions} />
            <Metric variant="stat" size="lg" label={tt('weeklyReviewPanel.minutesMetric')} value={model.minutes ?? noData} />
            <Metric variant="stat" size="lg" label={tt('weeklyReviewPanel.avgRpeMetric')} value={model.rpe ?? noData}
              hint={tt('weeklyReviewPanel.feedbackCount', { count: model.feedbackCount })} />
            <Metric variant="stat" size="lg" label={tt('weeklyReviewPanel.activitiesMetric')} value={model.activities} />
          </Stack>
        </Panel>
      </Box>
      {model.reasons.length > 0 ? (
        <Box data-section="reasons">
          <Panel title={tt('weeklyReviewPanel.reasons')}>
            <StatusList ariaLabel={tt('weeklyReviewPanel.reasons')}>
              {model.reasons.map((reason) => <StatusRow key={reason} icon={<FactCheckOutlinedIcon />} label={reason} />)}
            </StatusList>
          </Panel>
        </Box>
      ) : null}
      <Typography variant="caption" color="text.secondary">{tt('weeklyReviewPanel.footerNote')}</Typography>
    </Stack>
  );
}
