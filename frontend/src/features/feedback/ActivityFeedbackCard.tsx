import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined';
import { Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';

import { StatusPill, Widget } from '@/ui';

import FeedbackForm from './FeedbackForm';
import { feedbackMessages } from './messages';
import { useActivityFeedback, useSaveFeedback } from './useFeedback';

/** Shows and edits the RPE of one activity (History → activity detail). */
export default function ActivityFeedbackCard({ activityId }: { activityId: string }) {
  const t = feedbackMessages.useT();
  const feedback = useActivityFeedback(activityId);
  const save = useSaveFeedback();
  const [editing, setEditing] = useState(false);

  if (feedback.isLoading) return null;
  const data = feedback.data;

  return (
    <Widget
      title={t('card.title')}
      icon={<RateReviewOutlinedIcon />}
      action={!editing ? (
        <Button size="small" onClick={() => setEditing(true)}>{data ? t('card.edit') : t('card.rate')}</Button>
      ) : undefined}
    >
      {editing ? (
        <FeedbackForm
          initial={data ?? null}
          saving={save.isPending}
          error={save.isError}
          onCancel={() => setEditing(false)}
          onSubmit={request => save.mutate({ activityId, request }, { onSuccess: () => setEditing(false) })}
        />
      ) : data ? (
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, alignItems: 'center' }}>
          <StatusPill tone="primary" label={t('card.rpeValue', { value: data.rpe ?? '—' })} />
          {data.legs != null ? <StatusPill label={t('card.legsValue', { value: data.legs })} /> : null}
          {data.sessionLoad != null ? <StatusPill label={t('card.load', { value: Math.round(data.sessionLoad) })} /> : null}
          {data.source === 'WORKOUT_PLAYER' ? <StatusPill size="sm" label={t('card.fromPlayer')} /> : null}
          {data.note ? <Typography variant="body2" sx={{ color: 'text.secondary', width: '100%' }}>{data.note}</Typography> : null}
        </Stack>
      ) : (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('card.missing')}</Typography>
      )}
    </Widget>
  );
}
