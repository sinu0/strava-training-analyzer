import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import { Box, Stack, Typography } from '@mui/material';

import { useWeeklyReview } from '@/hooks/useTrainingContext';
import { getLocale, useI18n } from '@/i18n';
import { EmptyValue, ErrorState, LoadingState, Metric, StatusList, StatusRow, useTokens } from '@/ui';

import { trainingMessages } from './messages';

function day(value: string) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** Last week's review: the recommendation as the verdict, four key numbers, then the reasons as a list. */
export default function WeeklyReviewPanel() {
  const t = trainingMessages.useT();
  const { t: common } = useI18n();
  const tokens = useTokens();
  const review = useWeeklyReview();
  if (review.isLoading) return <LoadingState message={t('weeklyReviewPanel.loading')} />;
  if (review.isError || !review.data) return <ErrorState message={t('weeklyReviewPanel.error')} onRetry={() => void review.refetch()} />;
  const data = review.data;
  const noData = <EmptyValue label={common('common.noData')} />;
  return (
    <Box component="section" aria-label={t('weeklyReviewPanel.title', { from: data.from, to: data.to })}>
      <Typography variant="overline" sx={{ color: tokens.action.primaryInk, display: 'block' }}>
        {t('weeklyReviewPanel.eyebrow', { from: day(data.from), to: day(data.to) })}
      </Typography>
      <Typography component="h2" variant="h4" sx={tokens.type.display}>{t('weeklyReviewPanel.heading')}</Typography>
      <Typography variant="body1" sx={{ mt: 0.75, maxWidth: 760 }}>{data.recommendation}</Typography>
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', columnGap: { xs: 3, sm: 5 }, rowGap: 2, mt: 3 }}>
        <Metric variant="stat" size="lg" label={t('weeklyReviewPanel.sessionsMetric')} value={`${data.completedSessions} / ${data.plannedSessions}`} />
        <Metric variant="stat" size="lg" label={t('weeklyReviewPanel.minutesMetric')}
          value={data.actualMinutes == null || data.plannedMinutes == null ? noData : `${data.actualMinutes} / ${data.plannedMinutes}`} />
        <Metric variant="stat" size="lg" label={t('weeklyReviewPanel.avgRpeMetric')} value={data.averageRpe == null ? noData : data.averageRpe.toLocaleString(getLocale(), { maximumFractionDigits: 1, minimumFractionDigits: 1 })}
          hint={t('weeklyReviewPanel.feedbackCount', { count: data.feedbackCount })} />
        <Metric variant="stat" size="lg" label={t('weeklyReviewPanel.activitiesMetric')} value={data.activityCount} />
      </Stack>
      {data.reasons.length > 0 ? (
        <Box sx={{ mt: 3, maxWidth: 760 }}>
          <StatusList ariaLabel={t('weeklyReviewPanel.reasons')}>
            {data.reasons.map(reason => <StatusRow key={reason} icon={<FactCheckOutlinedIcon />} label={reason} />)}
          </StatusList>
        </Box>
      ) : null}
      <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 2 }}>{t('weeklyReviewPanel.footerNote')}</Typography>
    </Box>
  );
}
