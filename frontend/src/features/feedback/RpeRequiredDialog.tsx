import { Dialog, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { StatusPill } from '@/ui';
import { formatDateTime } from '@/utils/formatters';

import FeedbackForm from './FeedbackForm';
import { feedbackMessages } from './messages';
import { usePendingFeedback, useSaveFeedback } from './useFeedback';

/**
 * Blocking dialog: every activity imported since RPE became required must be rated before the app
 * can be used. It cannot be dismissed: there is no close button and `onClose` ignores Esc and backdrop
 * clicks. Ratings stay editable later on the activity page.
 */
export default function RpeRequiredDialog() {
  const t = feedbackMessages.useT();
  const pending = usePendingFeedback();
  const save = useSaveFeedback();
  const items = pending.data?.items ?? [];
  const current = items[0];

  if (!current) return null;
  const locale = getLocale();
  const minutes = current.movingTimeSec != null ? Math.round(current.movingTimeSec / 60) : null;
  const km = current.distanceM != null && current.distanceM > 0
    ? new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(current.distanceM / 1000) : null;

  return (
    <Dialog open onClose={() => undefined} fullWidth maxWidth="sm" aria-labelledby="rpe-dialog-title">
      <DialogTitle id="rpe-dialog-title">
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <span>{t('dialog.title')}</span>
          {items.length > 1 ? <StatusPill size="sm" label={t('dialog.counter', { current: 1, total: items.length })} /> : null}
        </Stack>
      </DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>{t('dialog.intro')}</Typography>
        <Typography variant="h6">{current.name}</Typography>
        <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
          {current.startedAt ? formatDateTime(current.startedAt, { dateStyle: 'medium', timeStyle: 'short' }) : ''}
          {minutes != null ? ` · ${t('dialog.minutes', { minutes })}` : ''}
          {km != null ? ` · ${t('dialog.km', { km })}` : ''}
        </Typography>
        <FeedbackForm
          key={current.activityId}
          saving={save.isPending}
          error={save.isError}
          onSubmit={request => save.mutate({ activityId: current.activityId as string, request })}
        />
      </DialogContent>
    </Dialog>
  );
}
