import WbTwilightOutlinedIcon from '@mui/icons-material/WbTwilightOutlined';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';

import { useReadiness, useSaveReadinessCheckIn } from '@/hooks/useAnalytics';
import type { SaveReadinessCheckInInput } from '@/types/analytics';
import { StatusPill, Widget } from '@/ui';
import { localDate } from '@/utils/localDate';

import { checkInMessages } from './messages';


const QUESTIONS = ['sleepQuality', 'legFreshness', 'motivation', 'soreness'] as const;
type Question = (typeof QUESTIONS)[number];

/** Hooper-style morning check-in (sleep, legs, motivation, soreness; 1-5). Never blocks the screen. */
export default function MorningCheckInCard() {
  const t = checkInMessages.useT();
  const readiness = useReadiness();
  const save = useSaveReadinessCheckIn();
  const existing = readiness.data?.checkIn;
  const doneToday = existing?.date === localDate();
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Partial<Record<Question, number>>>({});

  if (readiness.isLoading) return null;

  if (doneToday && !editing && existing) {
    return (
      <Widget title={t('doneTitle')} icon={<WbTwilightOutlinedIcon />}
        action={<Button size="small" onClick={() => {
          setValues({ sleepQuality: existing.sleepQuality, legFreshness: existing.legFreshness,
            motivation: existing.motivation, soreness: existing.soreness });
          setEditing(true);
        }}>{t('edit')}</Button>}>
        <StatusPill tone="success" label={t('summary', {
          sleepQuality: existing.sleepQuality, legFreshness: existing.legFreshness,
          motivation: existing.motivation, soreness: existing.soreness,
        })} />
      </Widget>
    );
  }

  const complete = QUESTIONS.every(question => values[question] != null);
  return (
    <Widget title={t('title')} subtitle={t('subtitle')} icon={<WbTwilightOutlinedIcon />}>
      <Stack spacing={1.5}>
        {QUESTIONS.map(question => (
          <Box key={question}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Typography variant="subtitle2" id={`checkin-${question}`}>{t(`questions.${question}.label`)}</Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                1 = {t(`questions.${question}.low`)} · 5 = {t(`questions.${question}.high`)}
              </Typography>
            </Stack>
            <Stack role="radiogroup" aria-labelledby={`checkin-${question}`} direction="row" spacing={0.75} sx={{ mt: 0.5 }}>
              {[1, 2, 3, 4, 5].map(value => (
                <Button key={value} role="radio" aria-checked={values[question] === value}
                  aria-label={`${t(`questions.${question}.label`)} ${value}`}
                  variant={values[question] === value ? 'contained' : 'outlined'} size="small"
                  onClick={() => setValues(current => ({ ...current, [question]: value }))}
                  sx={{ flex: 1, minWidth: 0 }}>
                  {value}
                </Button>
              ))}
            </Stack>
          </Box>
        ))}
        {save.isError ? <Alert severity="error">{t('error')}</Alert> : null}
        <Box>
          <Button variant="contained" disabled={!complete || save.isPending}
            onClick={() => save.mutate(values as SaveReadinessCheckInInput, { onSuccess: () => setEditing(false) })}>
            {save.isPending ? t('saving') : t('save')}
          </Button>
        </Box>
      </Stack>
    </Widget>
  );
}
