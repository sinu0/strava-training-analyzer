import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import { Alert, Box, Button, Divider, Stack, Typography } from '@mui/material';
import { useState } from 'react';

import { useReadiness, useSaveReadinessCheckIn } from '@/features/checkin/useReadiness';
import type { SaveReadinessCheckInInput } from '@/types/analytics';
import { CheckInScale, Panel, ProgressTrack, RoundAction, StatusPill, type Tone } from '@/ui';
import { localDate } from '@/utils/localDate';

import { checkInMessages } from './messages';

const QUESTIONS = ['sleepQuality', 'legFreshness', 'motivation', 'soreness'] as const;
type Question = (typeof QUESTIONS)[number];

/** Soreness reads the other way round: 5 is bad. */
const toneOf = (question: Question, value: number): Tone => {
  const good = question === 'soreness' ? 6 - value : value;
  return good >= 4 ? 'success' : good === 3 ? 'warning' : 'error';
};

/** Hooper-style morning check-in (sleep, legs, motivation, soreness; 1-5) as the Today check-in panel. Never blocks the screen. */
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
      <Panel icon={<TaskAltRoundedIcon />} title={t('title')} headingComponent="h2"
        action={(
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <StatusPill tone="success" label={t('done')} />
            <RoundAction variant="bubble" size="md" aria-label={t('edit')} icon={<EditOutlinedIcon />} onClick={() => {
              setValues({ sleepQuality: existing.sleepQuality, legFreshness: existing.legFreshness, motivation: existing.motivation, soreness: existing.soreness });
              setEditing(true);
            }} />
          </Stack>
        )}>
        <Stack direction="row" divider={<Divider orientation="vertical" flexItem />} spacing={2} sx={{ mt: 1.5 }}>
          {QUESTIONS.map((question) => (
            <Box key={question} sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" noWrap>{t(`questions.${question}.short`)}</Typography>
              <Typography variant="h3" component="p">{t('outOfFive', { value: existing[question] })}</Typography>
              <ProgressTrack value={existing[question] * 20} tone={toneOf(question, existing[question])} size="xs" ariaLabel={t(`questions.${question}.label`)} />
            </Box>
          ))}
        </Stack>
      </Panel>
    );
  }

  const complete = QUESTIONS.every(question => values[question] != null);
  return (
    <Panel icon={<MonitorHeartOutlinedIcon />} title={t('title')} description={t('subtitle')} headingComponent="h2">
      <Stack divider={<Divider />} sx={{ mt: 0.5 }}>
        {QUESTIONS.map(question => (
          <Box key={question} sx={{ py: 0.75 }}>
            <CheckInScale label={t(`questions.${question}.label`)} value={values[question] ?? null}
              ends={{ low: t(`questions.${question}.low`), high: t(`questions.${question}.high`) }}
              onChange={value => setValues(current => ({ ...current, [question]: value }))} />
          </Box>
        ))}
      </Stack>
      {save.isError ? <Alert severity="error" sx={{ mt: 1.5 }}>{t('error')}</Alert> : null}
      <Button variant="outlined" sx={{ mt: 2 }} disabled={!complete || save.isPending}
        onClick={() => save.mutate(values as SaveReadinessCheckInInput, { onSuccess: () => setEditing(false) })}>
        {save.isPending ? t('saving') : t('save')}
      </Button>
    </Panel>
  );
}
