import { Box, Button, Typography } from '@mui/material';
import { useState } from 'react';

import { EmptyValue, SectionHeader, StatusList, StatusPill, StatusRow } from '@/ui';

import FeedbackForm from './FeedbackForm';
import { feedbackMessages } from './messages';
import { useActivityFeedback, useSaveFeedback } from './useFeedback';

/** Shows and edits the RPE of one activity (History → activity detail) as a flat section. */
export default function ActivityFeedbackCard({ activityId }: { activityId: string }) {
  const t = feedbackMessages.useT();
  const feedback = useActivityFeedback(activityId);
  const save = useSaveFeedback();
  const [editing, setEditing] = useState(false);

  if (feedback.isLoading) return null;
  const data = feedback.data;

  return (
    <Box component="section">
      <SectionHeader
        title={t('card.title')}
        action={!editing ? (
          <Button size="small" onClick={() => setEditing(true)}>{data ? t('card.edit') : t('card.rate')}</Button>
        ) : undefined}
      />
      {editing ? (
        <FeedbackForm
          initial={data ?? null}
          saving={save.isPending}
          error={save.isError}
          onCancel={() => setEditing(false)}
          onSubmit={request => save.mutate({ activityId, request }, { onSuccess: () => setEditing(false) })}
        />
      ) : data ? (
        <StatusList ariaLabel={t('card.title')}>
          <StatusRow label={t('card.rpeValue', { value: data.rpe ?? '—' })} description={data.note || undefined}>
            {data.source === 'WORKOUT_PLAYER' ? <StatusPill size="sm" variant="outline" label={t('card.fromPlayer')} /> : null}
          </StatusRow>
          {data.legs != null ? <StatusRow label={t('card.legsValue', { value: data.legs })} /> : null}
          {data.sessionLoad != null ? (
            <StatusRow label={t('card.load', { value: Math.round(data.sessionLoad) })} />
          ) : null}
        </StatusList>
      ) : (
        <Typography component="div" sx={{ px: 1 }}><EmptyValue label={t('card.missing')} showLabel /></Typography>
      )}
    </Box>
  );
}
