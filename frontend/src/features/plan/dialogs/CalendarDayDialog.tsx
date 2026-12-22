import CloseIcon from '@mui/icons-material/Close';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { Alert, Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Box, Chip, Stack, IconButton } from '@mui/material';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import ConfirmDelete from '@/components/common/ConfirmDelete';
import WorkoutPowerChart from '@/features/workout/chart/WorkoutPowerChart';
import { scheduledExportUrl } from '@/features/workout/workoutApi';
import {
  useUpdatePlanStatus,
  useDeleteTrainingPlan,
  useRecordAdjustmentFeedback,
} from '@/hooks/useTrainingPlan';
import { getLocale } from '@/i18n';
import type { CalendarDay } from '@/types/training';
import { type WorkoutCategory } from '@/types/training';
import { Panel } from '@/ui';
import { formatNumber } from '@/utils/formatters';
import { localDate, parseLocalDate } from '@/utils/localDate';
import { CATEGORY_LABELS } from '@/utils/workoutCategory';

import { trainingMessages } from './messages';
import RideLinkPanel from './RideLinkPanel';

interface CalendarDayDialogProps {
  day: CalendarDay | null;
  open: boolean;
  onClose: () => void;
}

export default function CalendarDayDialog({ day: originalDay, open, onClose }: CalendarDayDialogProps) {
  const t = trainingMessages.useT();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const updateStatus = useUpdatePlanStatus();
  const navigate = useNavigate();
  const deletePlan = useDeleteTrainingPlan();
  const recordAdjustmentFeedback = useRecordAdjustmentFeedback();

  if (!originalDay) return null;
  const sessions = originalDay.sessions ?? [];
  const selected = sessions.find((session) => session.planned.id === selectedId) ?? sessions[0];
  const day = selected ? { ...originalDay, ...selected, adjustment: selected === sessions[0] ? originalDay.adjustment : null } : originalDay;
  const { planned, actual } = day;
  const scenarios = buildDecisionScenarios(day);

  const handleStatus = (status: 'COMPLETED' | 'SKIPPED') => {
    if (planned) updateStatus.mutate({ id: planned.id, status }, { onSuccess: onClose });
  };

  const handleDelete = () => {
    if (planned) deletePlan.mutate(planned.id, { onSuccess: onClose });
  };

  const handleAdjustmentFeedback = (feedback: 'ACCEPTED' | 'REJECTED') => {
    if (!day.adjustment) return;
    recordAdjustmentFeedback.mutate({
      date: day.date,
      planId: planned?.id ?? null,
      suggestionType: day.adjustment.type,
      suggestionTitle: day.adjustment.title,
      feedback,
    }, { onSuccess: onClose }); // the answered suggestion is gone from the refreshed calendar
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {parseLocalDate(day.date).toLocaleDateString(getLocale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        <IconButton onClick={onClose} size="small" aria-label={t('calendarDayDialog.closeAria')}><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {sessions.length > 1 && (
          <Stack
            direction="row"
            aria-label={t('calendarDayDialog.sessionsAria')}
            sx={{
              gap: 1,
              mb: 2,
              flexWrap: 'wrap'
            }}>
            {sessions.map((session, index) => (
              <Button key={session.planned.id} size="small"
                variant={session.planned.id === planned?.id ? 'contained' : 'outlined'}
                onClick={() => setSelectedId(session.planned.id)}>
                {t('calendarDayDialog.sessionButton', {
                  index: index + 1,
                  description: session.planned.plannedDescription || session.planned.plannedType || t('calendarDayDialog.defaultWorkoutName'),
                })}
              </Button>
            ))}
          </Stack>
        )}
        {!!planned && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" gutterBottom>{t('calendarDayDialog.plannedTitle')}</Typography>
            <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
              {!!planned.plannedType && <Chip label={CATEGORY_LABELS[planned.plannedType as WorkoutCategory] ?? planned.plannedType} size="small" color="warning" />}
              {planned.plannedTss != null && <Chip label={`${planned.plannedTss} TSS`} size="small" variant="outlined" />}
              {planned.plannedDurationMin != null && <Chip label={`${planned.plannedDurationMin} min`} size="small" variant="outlined" />}
            </Stack>
            {!!planned.plannedDescription && <Typography color="text.secondary"
              variant="body2"
              sx={{ mb: 1 }}>{planned.plannedDescription}</Typography>}
            {!!planned.workoutTemplateName && planned.workoutTemplateName !== planned.plannedDescription && <Typography variant="body2" sx={{ mb: 1 }}>{t('calendarDayDialog.templateLabel', { name: planned.workoutTemplateName })}</Typography>}
            {!!planned.workoutStepsSnapshot?.length && <Box sx={{ mt: 1 }}><WorkoutPowerChart steps={planned.workoutStepsSnapshot} /></Box>}
            {planned.ftpWatts ? <Typography color="text.secondary" variant="caption">{t('calendarDayDialog.plannedFtp', { ftp: planned.ftpWatts })}</Typography> : null}
          </Box>
        )}

        {!!day.projection && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" gutterBottom>{t('calendarDayDialog.projectionTitle')}</Typography>
            <Stack direction="row" spacing={1} sx={{ mb: 1, flexWrap: 'wrap' }}>
              <Chip label={`CTL ${formatNumber(day.projection.projectedCtl)}`} size="small" variant="outlined" />
              <Chip label={`ATL ${formatNumber(day.projection.projectedAtl)}`} size="small" variant="outlined" />
              <Chip label={`TSB ${day.projection.projectedTsb > 0 ? '+' : ''}${formatNumber(day.projection.projectedTsb)}`} size="small" variant="outlined" />
              <Chip label={t('calendarDayDialog.readinessChip', { value: day.projection.projectedReadiness })} size="small" variant="outlined" />
              <Chip label={day.projection.dayLabel} size="small" color="primary" />
            </Stack>
          </Box>
        )}

        {!!day.adjustment && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            <Typography variant="subtitle2">{day.adjustment.title}</Typography>
            <Typography variant="body2">{day.adjustment.description}</Typography>
            {day.adjustment.memoryHint ? (
              <Typography color="text.secondary"
                variant="body2"
                sx={{ mt: 1 }}>
                {day.adjustment.memoryHint}
              </Typography>
            ) : null}
            <Stack direction="row" spacing={1} sx={{ mt: 1.5, flexWrap: 'wrap' }}>
              <Button
                size="small"
                variant="outlined"
                onClick={() => handleAdjustmentFeedback('ACCEPTED')}
                disabled={recordAdjustmentFeedback.isPending}
              >
                {t('calendarDayDialog.acceptSuggestion')}
              </Button>
              <Button
                size="small"
                variant="text"
                onClick={() => handleAdjustmentFeedback('REJECTED')}
                disabled={recordAdjustmentFeedback.isPending}
              >
                {t('calendarDayDialog.rejectSuggestion')}
              </Button>
            </Stack>
          </Alert>
        )}

        {!!planned && !!day.projection && (!!day.adjustment || day.projection.projectedReadiness != null) && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2" gutterBottom>{t('calendarDayDialog.decisionSimulatorTitle')}</Typography>
            <Alert severity="info" sx={{ mb: 1.5 }}>
              <Typography variant="subtitle2">{t('calendarDayDialog.whyTitle')}</Typography>
              <Typography variant="body2">
                {day.adjustment?.description ?? t('calendarDayDialog.whyFallback', { dayLabel: day.projection.dayLabel, readiness: day.projection.projectedReadiness })}
              </Typography>
            </Alert>
            <Stack spacing={1}>
              {scenarios.map((scenario) => (
                <Panel key={scenario.title} variant="inset">
                  <Stack direction="row" spacing={1} sx={{ mb: 1, flexWrap: 'wrap' }}>
                    <Chip label={scenario.title} size="small" color={scenario.color} />
                    <Chip label={t('calendarDayDialog.readinessScenario', { value: scenario.readiness })} size="small" variant="outlined" />
                    <Chip label={t('calendarDayDialog.loadScenario', { value: scenario.tssLabel })} size="small" variant="outlined" />
                  </Stack>
                  <Typography variant="body2">{scenario.description}</Typography>
                </Panel>
              ))}
            </Stack>
          </Box>
        )}

        {!!day.execution && (
          <Alert severity={executionSeverity(day.execution.outcome)} sx={{ mb: 2 }}>
            <Stack direction="row" spacing={1} sx={{ mb: 1, flexWrap: 'wrap' }}>
              <Chip label={day.execution.label} size="small" color={executionChipColor(day.execution.outcome)} />
              <Chip label={day.execution.score != null ? t('calendarDayDialog.executionScore', { value: day.execution.score }) : t('calendarDayDialog.executionScoreUnavailable')} size="small" variant="outlined" />
              {day.execution.tssCompliance != null && (
                <Chip label={`TSS ${Math.round(day.execution.tssCompliance)}%`} size="small" variant="outlined" />
              )}
              {day.execution.durationCompliance != null && (
                <Chip label={t('calendarDayDialog.durationCompliance', { value: Math.round(day.execution.durationCompliance) })} size="small" variant="outlined" />
              )}
              {day.execution.intervalCompliance != null && (
                <Chip label={t('calendarDayDialog.intervalCompliance', { value: Math.round(day.execution.intervalCompliance) })} size="small" variant="outlined" />
              )}
              {day.execution.zoneCompliance != null && (
                <Chip label={t('calendarDayDialog.zoneCompliance', { value: Math.round(day.execution.zoneCompliance) })} size="small" variant="outlined" />
              )}
              {day.execution.primaryLimiter ? (
                <Chip label={t('calendarDayDialog.limiterChip', { value: executionLimiterLabel(day.execution.primaryLimiter) })} size="small" variant="outlined" />
              ) : null}
            </Stack>
            <Typography variant="body2">{day.execution.description}</Typography>
            {day.execution.nextDayAdvice ? (
              <Typography color="text.secondary"
                variant="body2"
                sx={{ mt: 1 }}>
                {t('calendarDayDialog.nextDayAdvice', { advice: day.execution.nextDayAdvice })}
              </Typography>
            ) : null}
          </Alert>
        )}

        {!!actual && (
          <Box>
            <Typography variant="subtitle2" gutterBottom>{t('calendarDayDialog.completedActivityTitle')}</Typography>
            <Typography variant="body2">{actual.name}</Typography>
            <Typography color="text.secondary" variant="body2">
              {actual.durationMin != null ? `${actual.durationMin} min` : t('calendarDayDialog.durationUnknown')} · {actual.distanceKm != null ? `${formatNumber(actual.distanceKm)} km` : t('calendarDayDialog.distanceUnknown')}
              {actual.tss != null ? ` · ${actual.tss} TSS` : ''}
            </Typography>
          </Box>
        )}

        {!!planned && needsRideLink(planned) && <RideLinkPanel key={planned.id} planId={planned.id} onLinked={onClose} />}

        {(originalDay.activities ?? []).filter((activity) => activity.id !== actual?.id).map((activity) => (
          <Box key={activity.id} sx={{ mt: 1 }}>
            <Button size="small" onClick={() => navigate(`/activities/${activity.id}`)}>{activity.name}</Button>
            <Typography color="text.secondary" variant="caption">{t('calendarDayDialog.remainingActivity')}</Typography>
          </Box>
        ))}

        {!planned && !actual && (
          <Typography color="text.secondary" variant="body2">{t('calendarDayDialog.noPlanNoActual')}</Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ justifyContent: 'space-between', px: 2 }}>
        <Box>
          {!!planned && <>
              <Button size="small" component="a" href={scheduledExportUrl(planned.id, 'fit')}>{t('calendarDayDialog.downloadFit')}</Button>
              <Button size="small" component="a" href={scheduledExportUrl(planned.id, 'zwo')}>{t('calendarDayDialog.downloadZwo')}</Button>
            </>}
        </Box>
        <Box>
          {!planned && day.date >= localDate() && (
            <Button variant="contained" onClick={() => { onClose(); navigate(`/training?tab=library&date=${day.date}`); }}>{t('calendarDayDialog.planWorkout')}</Button>
          )}
          {!!planned && planned.status === 'PLANNED' && <>
              <Button size="small" variant="contained" startIcon={<PlayArrowIcon />} onClick={() => { onClose(); navigate(`/training/workouts/${planned.id}`); }}>{t('calendarDayDialog.start')}</Button>
              <Button size="small" color="success" onClick={() => handleStatus('COMPLETED')}>{t('calendarDayDialog.markCompleted')}</Button>
              <Button size="small" color="warning" onClick={() => handleStatus('SKIPPED')}>{t('calendarDayDialog.skip')}</Button>
            </>}
          {!!planned && (
            <ConfirmDelete name={planned.workoutTemplateName ?? planned.plannedDescription ?? t('calendarDayDialog.defaultWorkoutName')} onConfirm={handleDelete}>
              {(ask) => <Button size="small" color="error" onClick={ask}>{t('calendarDayDialog.delete')}</Button>}
            </ConfirmDelete>
          )}
        </Box>
      </DialogActions>
    </Dialog>
  );
}

/** A past or current finished plan without a ride, or one matching left AMBIGUOUS; a skipped plan has no run to link. */
export function needsRideLink(plan: { date: string; status: string; actualActivityId: string | null; activityMatchStatus?: string | null }) {
  if (plan.actualActivityId) return false;
  if (plan.activityMatchStatus === 'AMBIGUOUS') return true;
  return plan.date <= localDate(new Date()) && ['COMPLETED', 'PARTIAL'].includes(plan.status);
}

function executionChipColor(outcome: string): 'success' | 'warning' | 'error' | 'info' {
  switch (outcome) {
    case 'WELL_EXECUTED':
      return 'success';
    case 'TOO_HARD':
    case 'MISSED_STIMULUS':
      return 'error';
    case 'TOO_EASY':
    case 'PARTIAL':
    default:
      return 'warning';
  }
}

function executionSeverity(outcome: string): 'success' | 'warning' | 'error' | 'info' {
  switch (outcome) {
    case 'WELL_EXECUTED':
      return 'success';
    case 'TOO_HARD':
    case 'MISSED_STIMULUS':
      return 'error';
    case 'TOO_EASY':
    case 'PARTIAL':
    default:
      return 'warning';
  }
}

function executionLimiterLabel(limiter: string) {
  switch (limiter) {
    case 'ON_TARGET':
      return trainingMessages.t('calendarDayDialog.limiterLabels.onTarget');
    case 'INTERVAL_QUALITY':
      return trainingMessages.t('calendarDayDialog.limiterLabels.intervalQuality');
    case 'PACE_CONTROL':
      return trainingMessages.t('calendarDayDialog.limiterLabels.paceControl');
    case 'VOLUME_SHORTFALL':
      return trainingMessages.t('calendarDayDialog.limiterLabels.volumeShortfall');
    case 'LOAD_SHORTFALL':
      return trainingMessages.t('calendarDayDialog.limiterLabels.loadShortfall');
    case 'TOO_HARD':
      return trainingMessages.t('calendarDayDialog.limiterLabels.tooHard');
    default:
      return trainingMessages.t('calendarDayDialog.limiterLabels.executionDefault');
  }
}

export function buildDecisionScenarios(day: CalendarDay) {
  const projectedReadiness = day.projection?.projectedReadiness;
  if (projectedReadiness == null) return [];
  const plannedTss = day.planned?.plannedTss ?? 0;
  const t = trainingMessages.t;

  return [
    {
      title: t('calendarDayDialog.scenarios.keepTitle'),
      readiness: projectedReadiness,
      tssLabel: `${plannedTss} TSS`,
      color: 'primary' as const,
      description: t('calendarDayDialog.scenarios.keepDescription', { dayLabel: day.projection?.dayLabel ?? '' }),
    },
    {
      title: t('calendarDayDialog.scenarios.reduceTitle'),
      readiness: Math.min(100, projectedReadiness + 8),
      tssLabel: `${Math.max(0, Math.round(plannedTss * 0.75))} TSS`,
      color: 'warning' as const,
      description: t('calendarDayDialog.scenarios.reduceDescription'),
    },
    {
      title: t('calendarDayDialog.scenarios.moveTitle'),
      readiness: Math.min(100, projectedReadiness + 12),
      tssLabel: t('calendarDayDialog.scenarios.laterTssLabel', { tss: plannedTss }),
      color: 'info' as const,
      description: t('calendarDayDialog.scenarios.moveDescription'),
    },
    {
      title: t('calendarDayDialog.scenarios.dropTitle'),
      readiness: Math.min(100, projectedReadiness + 18),
      tssLabel: '0 TSS',
      color: 'success' as const,
      description: t('calendarDayDialog.scenarios.dropDescription'),
    },
  ];
}
