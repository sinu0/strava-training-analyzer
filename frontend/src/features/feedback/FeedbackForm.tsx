import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';

import { feedbackMessages } from './messages';

import type { ActivityFeedbackRequest } from './types';

const RPE_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const LEG_VALUES = [1, 2, 3, 4, 5] as const;

type RpeKey = `rpe.anchors.v${(typeof RPE_VALUES)[number]}`;
type LegsKey = `legs.anchors.v${(typeof LEG_VALUES)[number]}`;

export interface FeedbackFormProps {
  initial?: ActivityFeedbackRequest | null;
  saving: boolean;
  error: boolean;
  onSubmit: (request: ActivityFeedbackRequest) => void;
  onCancel?: () => void;
}

/** Session RPE on Borg's CR-10 scale with verbal anchors (Foster 2001), optional leg freshness and note. */
export default function FeedbackForm({ initial, saving, error, onSubmit, onCancel }: FeedbackFormProps) {
  const t = feedbackMessages.useT();
  const [rpe, setRpe] = useState<number | null>(initial?.rpe ?? null);
  const [legs, setLegs] = useState<number | null>(initial?.legs ?? null);
  const [note, setNote] = useState(initial?.note ?? '');

  return (
    <Stack spacing={2.25}>
      <Box>
        <Typography variant="subtitle2" id="rpe-label">{t('rpe.label')}</Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('rpe.hint')}</Typography>
        <Box
          role="radiogroup"
          aria-labelledby="rpe-label"
          sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(5, 1fr)', sm: 'repeat(10, 1fr)' }, gap: 0.75, mt: 1 }}
        >
          {RPE_VALUES.map(value => (
            <Button
              key={value}
              role="radio"
              aria-checked={rpe === value}
              aria-label={`${value} — ${t(`rpe.anchors.v${value}` as RpeKey)}`}
              variant={rpe === value ? 'contained' : 'outlined'}
              onClick={() => setRpe(value)}
              sx={{ minWidth: 0, px: 0, fontWeight: 800 }}
            >
              {value}
            </Button>
          ))}
        </Box>
        <Typography variant="body2" sx={{ mt: 0.75, minHeight: 20, fontWeight: 600 }}>
          {rpe != null ? t(`rpe.anchors.v${rpe}` as RpeKey) : ''}
        </Typography>
      </Box>
      <Box>
        <Typography variant="subtitle2" id="legs-label">{t('legs.label')}</Typography>
        <Stack role="radiogroup" aria-labelledby="legs-label" direction="row" spacing={0.75} sx={{ mt: 1, flexWrap: 'wrap', rowGap: 0.75 }}>
          {LEG_VALUES.map(value => (
            <Button
              key={value}
              role="radio"
              aria-checked={legs === value}
              size="small"
              variant={legs === value ? 'contained' : 'outlined'}
              onClick={() => setLegs(legs === value ? null : value)}
            >
              {t(`legs.anchors.v${value}` as LegsKey)}
            </Button>
          ))}
        </Stack>
      </Box>
      <TextField
        label={t('note')}
        value={note}
        onChange={event => setNote(event.target.value)}
        multiline
        minRows={2}
        size="small"
      />
      {error ? <Alert severity="error">{t('saveError')}</Alert> : null}
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        {onCancel ? <Button onClick={onCancel} disabled={saving}>{t('card.cancel')}</Button> : null}
        <Button
          variant="contained"
          disabled={rpe == null || saving}
          onClick={() => rpe != null && onSubmit({ rpe, legs: legs ?? undefined, note: note.trim() || undefined })}
        >
          {saving ? t('saving') : t('save')}
        </Button>
      </Stack>
    </Stack>
  );
}
