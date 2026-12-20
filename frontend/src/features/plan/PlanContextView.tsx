import EventBusyOutlinedIcon from '@mui/icons-material/EventBusyOutlined';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import { Alert, Box, Button, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';

import { trainingMessages } from '@/features/plan/dialogs/messages';
import type { TrainingConstraint, TrainingContext } from '@/types/trainingContext';
import { ErrorState, LoadingState, PageHeader, Panel, StatusList, StatusRow } from '@/ui';

import { canAddConstraint, setDayMinutes, WEEK_DAYS, weeklyMinutes } from './contextModel';
import { planMessages } from './messages';

const GOAL_KEYS = { FTP: 'ftp', ENDURANCE: 'endurance', CONSISTENCY: 'consistency', EVENT: 'event' } as const;

export interface PlanContextViewProps {
  /** Loaded context; null while loading or on error. */
  context: TrainingContext | null;
  status: 'loading' | 'error' | 'ready';
  onRetry: () => void;
  /** Saves the form; `onSaved` gets the stored context back. */
  onSave: (form: TrainingContext, onSaved: (saved: TrainingContext) => void) => void;
  save: { pending: boolean; error: boolean; success: boolean };
  /** Today, the default range of a new constraint when the context has no `asOf`. */
  today: string;
  /** Dates formatted in the screen locale. */
  formatDay: (value: string) => string;
}

/** Plan → Goal and availability: the goal and weekly minutes, the calendar constraints as a divided list, one save. Props only. */
export default function PlanContextView({ context, status, onRetry, ...form }: PlanContextViewProps) {
  const t = planMessages.useT();
  const tt = trainingMessages.useT();
  if (status === 'loading') return <LoadingState message={tt('trainingContextPanel.loadingContext')} />;
  if (status === 'error' || !context) return <ErrorState message={tt('trainingContextPanel.errorContext')} onRetry={onRetry} />;
  return (
    <Stack spacing={3}>
      <PageHeader variant="ruled" eyebrow={t('pageEyebrow')} title={t('tabs.context')} />
      <ContextForm initial={context} {...form} />
    </Stack>
  );
}

function ContextForm({ initial, onSave, save, today, formatDay }: Omit<PlanContextViewProps, 'context' | 'status' | 'onRetry'> & { initial: TrainingContext }) {
  const t = trainingMessages.useT();
  const [form, setForm] = useState(initial);
  const [constraint, setConstraint] = useState<TrainingConstraint>({ from: initial.asOf ?? today, to: initial.asOf ?? today, type: 'BLOCKED', note: '' });
  const set = <K extends keyof TrainingContext>(key: K, value: TrainingContext[K]) => setForm((current) => ({ ...current, [key]: value }));
  const goalLabel = form.goalType ? t(`trainingContextPanel.goalOptions.${GOAL_KEYS[form.goalType]}`) : t('trainingContextPanel.noGoal');

  return (
    <Stack component="form" spacing={3} onSubmit={(event) => { event.preventDefault(); onSave(form, setForm); }}>
      <Box>
        <Typography variant="h4" component="p">
          {t('trainingContextPanel.summary', { goal: goalLabel, minutes: weeklyMinutes(form.availableMinutes) })}
          {form.deadline ? ` · ${t('trainingContextPanel.summaryDeadline', { date: formatDay(form.deadline) })}` : ''}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
          {t('trainingContextPanel.timezoneInfo', { timezone: initial.timezone ?? t('trainingContextPanel.timezoneLocal') })}
        </Typography>
      </Box>
      <Box sx={{ display: 'grid', gap: 3, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '7fr 5fr' } }}>
        <Box data-section="goal">
          <Panel title={t('trainingContextPanel.goalSection')} icon={<FlagOutlinedIcon />}>
            <Grid container spacing={2} sx={{ pt: 1 }}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField fullWidth select label={t('trainingContextPanel.goalLabel')} value={form.goalType ?? ''} onChange={(e) => set('goalType', (e.target.value || undefined) as TrainingContext['goalType'])}>
                  <MenuItem value="">{t('trainingContextPanel.goalSelectPlaceholder')}</MenuItem>
                  {(Object.keys(GOAL_KEYS) as (keyof typeof GOAL_KEYS)[]).map((goal) => <MenuItem key={goal} value={goal}>{t(`trainingContextPanel.goalOptions.${GOAL_KEYS[goal]}`)}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField fullWidth type="number" label={form.goalType === 'FTP' ? t('trainingContextPanel.targetFtpLabel') : t('trainingContextPanel.targetValueLabel')}
                  value={form.targetValue ?? ''} onChange={(e) => set('targetValue', e.target.value === '' ? undefined : Number(e.target.value))} slotProps={{ htmlInput: { min: 1, step: 'any' } }} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField fullWidth type="date" label={t('trainingContextPanel.deadlineLabel')} value={form.deadline ?? ''} onChange={(e) => set('deadline', e.target.value || undefined)} slotProps={{ inputLabel: { shrink: true } }} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField fullWidth select label={t('trainingContextPanel.environmentLabel')} value={form.environment} onChange={(e) => set('environment', e.target.value as TrainingContext['environment'])}>
                  <MenuItem value="MIXED">{t('trainingContextPanel.environmentOptions.mixed')}</MenuItem>
                  <MenuItem value="INDOOR">{t('trainingContextPanel.environmentOptions.indoor')}</MenuItem>
                  <MenuItem value="OUTDOOR">{t('trainingContextPanel.environmentOptions.outdoor')}</MenuItem>
                </TextField>
              </Grid>
            </Grid>
            <Typography variant="eyebrow" component="h3" sx={{ mt: 3, mb: 1.5 }}>{t('trainingContextPanel.availabilitySection')}</Typography>
            <Grid container spacing={2}>
              {WEEK_DAYS.map((key) => {
                const label = t(`trainingContextPanel.days.${key.toLowerCase() as 'monday'}`);
                return (
                  <Grid key={key} size={{ xs: 6, sm: 3 }}>
                    <TextField fullWidth type="number" label={t('trainingContextPanel.minutesFieldLabel', { label })} value={form.availableMinutes[key] ?? ''}
                      slotProps={{ htmlInput: { min: 0, max: 720 } }} onChange={(e) => set('availableMinutes', setDayMinutes(form.availableMinutes, key, e.target.value))} />
                  </Grid>
                );
              })}
            </Grid>
          </Panel>
        </Box>
        <Box data-section="constraints">
          <Panel title={t('trainingContextPanel.constraintsTitle')} description={t('trainingContextPanel.constraintsHint')} icon={<EventBusyOutlinedIcon />}>
            {form.constraints.length > 0 ? (
              <StatusList ariaLabel={t('trainingContextPanel.constraintsTitle')}>
                {form.constraints.map((item, index) => (
                  <StatusRow key={`${item.from}-${item.to}-${item.type}-${item.note ?? ''}`} label={`${formatDay(item.from)} – ${formatDay(item.to)}`}
                    description={`${item.type === 'BLOCKED' ? t('trainingContextPanel.constraintTypeBlocked') : t('trainingContextPanel.constraintTypeReturn')}${item.note ? ` · ${item.note}` : ''}`}>
                    <Button type="button" size="small" onClick={() => set('constraints', form.constraints.filter((_, i) => i !== index))}
                      aria-label={t('trainingContextPanel.removeConstraintAria', { from: item.from })}>{t('trainingContextPanel.removeButton')}</Button>
                  </StatusRow>
                ))}
              </StatusList>
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>{t('trainingContextPanel.noConstraints')}</Typography>
            )}
            <Grid container spacing={2} sx={{ mt: 1.5 }}>
              <Grid size={6}><TextField fullWidth type="date" label={t('trainingContextPanel.fromLabel')} value={constraint.from} onChange={(e) => setConstraint((c) => ({ ...c, from: e.target.value }))} slotProps={{ inputLabel: { shrink: true } }} /></Grid>
              <Grid size={6}><TextField fullWidth type="date" label={t('trainingContextPanel.toLabel')} value={constraint.to} onChange={(e) => setConstraint((c) => ({ ...c, to: e.target.value }))} slotProps={{ inputLabel: { shrink: true } }} /></Grid>
              <Grid size={12}>
                <TextField fullWidth select label={t('trainingContextPanel.constraintTypeLabel')} value={constraint.type} onChange={(e) => setConstraint((c) => ({ ...c, type: e.target.value as TrainingConstraint['type'] }))}>
                  <MenuItem value="BLOCKED">{t('trainingContextPanel.constraintTypeBlocked')}</MenuItem>
                  <MenuItem value="RETURN_TO_TRAINING">{t('trainingContextPanel.constraintTypeReturn')}</MenuItem>
                </TextField>
              </Grid>
              <Grid size={12}><TextField fullWidth label={t('trainingContextPanel.noteLabel')} value={constraint.note ?? ''} onChange={(e) => setConstraint((c) => ({ ...c, note: e.target.value }))} slotProps={{ htmlInput: { maxLength: 500 } }} /></Grid>
            </Grid>
            <Button type="button" variant="outlined" sx={{ mt: 2 }} disabled={!canAddConstraint(constraint, form.constraints)}
              onClick={() => set('constraints', [...form.constraints, { ...constraint }])}>{t('trainingContextPanel.addConstraint')}</Button>
          </Panel>
        </Box>
      </Box>
      {save.error ? <Alert severity="error">{t('trainingContextPanel.saveError')}</Alert> : null}
      {save.success ? <Typography variant="body2" color="text.secondary" role="status">{t('trainingContextPanel.saveSuccess')}</Typography> : null}
      <Box><Button type="submit" variant="contained" disabled={save.pending}>{t('trainingContextPanel.saveButton')}</Button></Box>
    </Stack>
  );
}
