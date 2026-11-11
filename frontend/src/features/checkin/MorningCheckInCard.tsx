import WbTwilightOutlinedIcon from '@mui/icons-material/WbTwilightOutlined';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { useState } from 'react';

import { useReadiness, useSaveReadinessCheckIn } from '@/hooks/useAnalytics';
import type { SaveReadinessCheckInInput } from '@/types/analytics';
import { CheckInScale, StatusPill, Widget } from '@/ui';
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
        <StatusPill variant="outline" label={t('summary', {
          sleepQuality: existing.sleepQuality, legFreshness: existing.legFreshness,
          motivation: existing.motivation, soreness: existing.soreness,
        })} />
      </Widget>
    );
  }

  const complete = QUESTIONS.every(question => values[question] != null);
  return (
    <Widget title={t('title')} subtitle={t('subtitle')} icon={<WbTwilightOutlinedIcon />}>
      <Stack spacing={1.25}>
        {QUESTIONS.map(question => (
          <Box key={question}>
            <CheckInScale label={t(`questions.${question}.label`)} value={values[question] ?? null}
              onChange={value => setValues(current => ({ ...current, [question]: value }))} />
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.25 }}>
              1 = {t(`questions.${question}.low`)} · 5 = {t(`questions.${question}.high`)}
            </Typography>
          </Box>
        ))}
        {save.isError ? <Alert severity="error">{t('error')}</Alert> : null}
        <Box>
          <Button variant="outlined" disabled={!complete || save.isPending}
            onClick={() => save.mutate(values as SaveReadinessCheckInInput, { onSuccess: () => setEditing(false) })}>
            {save.isPending ? t('saving') : t('save')}
          </Button>
        </Box>
      </Stack>
    </Widget>
  );
}
