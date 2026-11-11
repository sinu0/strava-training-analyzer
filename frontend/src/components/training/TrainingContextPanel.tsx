import EventBusyOutlinedIcon from '@mui/icons-material/EventBusyOutlined';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import { Alert, Box, Button, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';

import { useSaveTrainingContext, useTrainingContext } from '@/hooks/useTrainingContext';
import { getLocale } from '@/i18n';
import type { TrainingConstraint, TrainingContext } from '@/types/trainingContext';
import { ErrorState, LoadingState, StatusList, StatusRow, Widget, WidgetCell, WidgetGrid, useTokens } from '@/ui';
import { localDate } from '@/utils/localDate';

import { trainingMessages } from './messages';

const DAY_LABEL_KEYS = {
  MONDAY: 'monday',
  TUESDAY: 'tuesday',
  WEDNESDAY: 'wednesday',
  THURSDAY: 'thursday',
  FRIDAY: 'friday',
  SATURDAY: 'saturday',
  SUNDAY: 'sunday',
} as const satisfies Record<string, string>;

const DAY_KEYS = Object.keys(DAY_LABEL_KEYS) as (keyof typeof DAY_LABEL_KEYS)[];

const GOAL_KEYS = { FTP: 'ftp', ENDURANCE: 'endurance', CONSISTENCY: 'consistency', EVENT: 'event' } as const;

function day(value: string) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString(getLocale(), { timeZone: 'UTC' });
}

function ContextForm({ initial }: { initial: TrainingContext }) {
  const t = trainingMessages.useT();
  const [form, setForm] = useState(initial);
  const [constraint, setConstraint] = useState<TrainingConstraint>({ from: initial.asOf ?? localDate(), to: initial.asOf ?? localDate(), type: 'BLOCKED', note: '' });
  const save = useSaveTrainingContext();
  const tokens = useTokens();
  const set = <K extends keyof TrainingContext>(key: K, value: TrainingContext[K]) => setForm(current => ({ ...current, [key]: value }));

  const goalLabel = form.goalType ? t(`trainingContextPanel.goalOptions.${GOAL_KEYS[form.goalType]}`) : t('trainingContextPanel.noGoal');
  const weeklyMinutes = DAY_KEYS.reduce((sum, key) => sum + (form.availableMinutes[key] ?? 0), 0);
  const range = (item: TrainingConstraint) => `${day(item.from)} – ${day(item.to)}`;

  return (
    <Stack component="form" spacing={3} onSubmit={event => {
      event.preventDefault();
      save.mutate(form, { onSuccess: saved => setForm(saved) });
    }}>
      <Box>
        <Typography component="h2" variant="h4" sx={tokens.type.display}>{t('trainingContextPanel.title')}</Typography>
        <Typography variant="body1" sx={{ mt: 0.75 }}>
          {t('trainingContextPanel.summary', { goal: goalLabel, minutes: weeklyMinutes })}
          {form.deadline ? ` · ${t('trainingContextPanel.summaryDeadline', { date: day(form.deadline) })}` : ''}
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.5 }}>
          {t('trainingContextPanel.timezoneInfo', { timezone: initial.timezone ?? t('trainingContextPanel.timezoneLocal') })}
        </Typography>
      </Box>
      <WidgetGrid>
        <WidgetCell span={7} tablet={12}>
          <Widget title={t('trainingContextPanel.goalSection')} icon={<FlagOutlinedIcon />}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth select label={t('trainingContextPanel.goalLabel')} value={form.goalType ?? ''} onChange={e => set('goalType', (e.target.value || undefined) as TrainingContext['goalType'])}>
                <MenuItem value="">{t('trainingContextPanel.goalSelectPlaceholder')}</MenuItem><MenuItem value="FTP">{t('trainingContextPanel.goalOptions.ftp')}</MenuItem><MenuItem value="ENDURANCE">{t('trainingContextPanel.goalOptions.endurance')}</MenuItem><MenuItem value="CONSISTENCY">{t('trainingContextPanel.goalOptions.consistency')}</MenuItem><MenuItem value="EVENT">{t('trainingContextPanel.goalOptions.event')}</MenuItem>
              </TextField></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label={form.goalType === 'FTP' ? t('trainingContextPanel.targetFtpLabel') : t('trainingContextPanel.targetValueLabel')} type="number" value={form.targetValue ?? ''} onChange={e => set('targetValue', e.target.value === '' ? undefined : Number(e.target.value))} slotProps={{ htmlInput: { min: 1, step: 'any' } }} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label={t('trainingContextPanel.deadlineLabel')} type="date" value={form.deadline ?? ''} onChange={e => set('deadline', e.target.value || undefined)} slotProps={{ inputLabel: { shrink: true } }} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth select label={t('trainingContextPanel.environmentLabel')} value={form.environment} onChange={e => set('environment', e.target.value as TrainingContext['environment'])}>
                <MenuItem value="MIXED">{t('trainingContextPanel.environmentOptions.mixed')}</MenuItem><MenuItem value="INDOOR">{t('trainingContextPanel.environmentOptions.indoor')}</MenuItem><MenuItem value="OUTDOOR">{t('trainingContextPanel.environmentOptions.outdoor')}</MenuItem>
              </TextField></Grid>
            </Grid>
            <Typography variant="subtitle2" component="h3" sx={{ color: 'text.secondary', mt: 3, mb: 1.5 }}>{t('trainingContextPanel.availabilitySection')}</Typography>
            <Grid container spacing={2}>
              {DAY_KEYS.map((key) => {
                const label = t(`trainingContextPanel.days.${DAY_LABEL_KEYS[key]}` as Parameters<typeof t>[0]);
                return (
                  <Grid key={key} size={{ xs: 6, sm: 3 }}><TextField fullWidth label={t('trainingContextPanel.minutesFieldLabel', { label })} type="number" value={form.availableMinutes[key] ?? ''} slotProps={{ htmlInput: { min: 0, max: 720 } }} onChange={e => {
                    const next = { ...form.availableMinutes };
                    if (e.target.value === '') delete next[key]; else next[key] = Number(e.target.value);
                    set('availableMinutes', next);
                  }} /></Grid>
                );
              })}
            </Grid>
          </Widget>
        </WidgetCell>
        <WidgetCell span={5} tablet={12}>
          <Widget title={t('trainingContextPanel.constraintsTitle')} subtitle={t('trainingContextPanel.constraintsHint')} icon={<EventBusyOutlinedIcon />}>
            {form.constraints.length > 0 ? (
              <StatusList ariaLabel={t('trainingContextPanel.constraintsTitle')}>
                {form.constraints.map((item, index) => (
                  <StatusRow key={`${item.from}-${item.to}-${item.type}-${item.note ?? ''}`} label={range(item)}
                    description={`${item.type === 'BLOCKED' ? t('trainingContextPanel.constraintTypeBlocked') : t('trainingContextPanel.constraintTypeReturn')}${item.note ? ` · ${item.note}` : ''}`}>
                    <Button type="button" size="small" onClick={() => set('constraints', form.constraints.filter((_, i) => i !== index))} aria-label={t('trainingContextPanel.removeConstraintAria', { from: item.from })}>{t('trainingContextPanel.removeButton')}</Button>
                  </StatusRow>
                ))}
              </StatusList>
            ) : (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('trainingContextPanel.noConstraints')}</Typography>
            )}
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid size={6}><TextField fullWidth type="date" label={t('trainingContextPanel.fromLabel')} value={constraint.from} onChange={e => setConstraint(c => ({ ...c, from: e.target.value }))} slotProps={{ inputLabel: { shrink: true } }} /></Grid>
              <Grid size={6}><TextField fullWidth type="date" label={t('trainingContextPanel.toLabel')} value={constraint.to} onChange={e => setConstraint(c => ({ ...c, to: e.target.value }))} slotProps={{ inputLabel: { shrink: true } }} /></Grid>
              <Grid size={12}><TextField fullWidth select label={t('trainingContextPanel.constraintTypeLabel')} value={constraint.type} onChange={e => setConstraint(c => ({ ...c, type: e.target.value as TrainingConstraint['type'] }))}>
                <MenuItem value="BLOCKED">{t('trainingContextPanel.constraintTypeBlocked')}</MenuItem><MenuItem value="RETURN_TO_TRAINING">{t('trainingContextPanel.constraintTypeReturn')}</MenuItem>
              </TextField></Grid>
              <Grid size={12}><TextField fullWidth label={t('trainingContextPanel.noteLabel')} value={constraint.note ?? ''} onChange={e => setConstraint(c => ({ ...c, note: e.target.value }))} slotProps={{ htmlInput: { maxLength: 500 } }} /></Grid>
            </Grid>
            <Button type="button" variant="outlined" sx={{ mt: 2 }} disabled={!constraint.from || !constraint.to || constraint.from > constraint.to || form.constraints.some(item => item.from === constraint.from && item.to === constraint.to && item.type === constraint.type && item.note === constraint.note)} onClick={() => set('constraints', [...form.constraints, { ...constraint }])}>{t('trainingContextPanel.addConstraint')}</Button>
          </Widget>
        </WidgetCell>
      </WidgetGrid>
      {!!save.isError && <Alert severity="error">{t('trainingContextPanel.saveError')}</Alert>}
      {!!save.isSuccess && <Typography variant="body2" sx={{ color: 'text.secondary' }} role="status">{t('trainingContextPanel.saveSuccess')}</Typography>}
      <Box><Button type="submit" variant="contained" disabled={save.isPending}>{t('trainingContextPanel.saveButton')}</Button></Box>
    </Stack>
  );
}

export default function TrainingContextPanel() {
  const t = trainingMessages.useT();
  const context = useTrainingContext();
  if (context.isLoading) return <LoadingState message={t('trainingContextPanel.loadingContext')} />;
  if (context.isError || !context.data) return <ErrorState message={t('trainingContextPanel.errorContext')} onRetry={() => void context.refetch()} />;
  return <ContextForm initial={context.data} />;
}
