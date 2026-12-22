
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Stack,
  TextField,
  Typography,
  Box,
  Divider,
  Alert,
} from '@mui/material';
import { useState, useMemo } from 'react';

import WorkoutPowerChart from '@/features/workout/chart/WorkoutPowerChart';
import { useCreateWorkoutEntry } from '@/hooks/useTrainingPlan';
import { useI18n } from '@/i18n';
import type { WorkoutTemplate, WorkoutStep } from '@/types/training';
import { ToggleGroup } from '@/ui';
import { localDate } from '@/utils/localDate';

import { trainingMessages } from './messages';


type ScaleMode = 'PROPORTIONAL' | 'EXTEND_RECOVERY' | 'ADD_INTERVALS';

interface Props {
  template: WorkoutTemplate | null;
  /** The day picked in the calendar; tomorrow without one. */
  initialDate?: string;
  open: boolean;
  onClose: () => void;
}

function scaleSteps(steps: WorkoutStep[], factor: number, mode: ScaleMode): WorkoutStep[] {
  return steps.map((step) => {
    if (step.type === 'interval') {
      if (mode === 'PROPORTIONAL') {
        return {
          ...step,
          onDurationSec: Math.round((step.onDurationSec ?? 0) * factor),
          offDurationSec: Math.round((step.offDurationSec ?? 0) * factor),
        };
      }
      if (mode === 'EXTEND_RECOVERY') {
        const totalIntervalSec = (step.onDurationSec ?? 0) * (step.repeat ?? 1);
        const totalOffSec = (step.offDurationSec ?? 0) * (step.repeat ?? 1);
        const availableSec = (totalIntervalSec + totalOffSec) * factor;
        const newOffPerRepeat = Math.max(
          30,
          Math.round((availableSec - totalIntervalSec) / (step.repeat ?? 1)),
        );
        return { ...step, offDurationSec: newOffPerRepeat };
      }
      if (mode === 'ADD_INTERVALS') {
        const newRepeat = Math.max(1, Math.round((step.repeat ?? 1) * factor));
        return { ...step, repeat: newRepeat };
      }
    }
    // the interval modes change only the intervals: warmup and cooldown stay as written
    if (mode !== 'PROPORTIONAL') return step;
    return { ...step, durationSec: Math.round((step.durationSec ?? 0) * factor) };
  });
}

export function calcTotalSec(steps: WorkoutStep[]): number {
  return steps.reduce((sum, s) => {
    if (s.type === 'interval') {
      return sum + ((s.onDurationSec ?? 0) + (s.offDurationSec ?? 0)) * (s.repeat ?? 1);
    }
    return sum + (s.durationSec ?? 0);
  }, 0);
}

/** The template's steps scaled towards `targetMin`; the interval modes change only the intervals. */
export function scaleToTarget(steps: WorkoutStep[], targetMin: number, mode: ScaleMode): WorkoutStep[] {
  const originalSec = calcTotalSec(steps);
  if (originalSec === 0) return steps;
  if (mode === 'PROPORTIONAL') return scaleSteps(steps, (targetMin * 60) / originalSec, mode);
  // the intervals take the target time left after the fixed steps
  const intervalSec = calcTotalSec(steps.filter((s) => s.type === 'interval'));
  if (intervalSec === 0) return steps;
  return scaleSteps(steps, Math.max(0, targetMin * 60 - (originalSec - intervalSec)) / intervalSec, mode);
}

function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return localDate(d);
}

export default function AddToCalendarDialog({ template, initialDate, open, onClose }: Props) {
  const t = trainingMessages.useT();
  const { t: common } = useI18n();
  const [date, setDate] = useState<string>(initialDate ?? tomorrow());
  const [targetMin, setTargetMin] = useState<number>(template?.targetDurationMin ?? 60);
  const [scaleMode, setScaleMode] = useState<ScaleMode>('PROPORTIONAL');
  const createEntry = useCreateWorkoutEntry();

  const scaledSteps = useMemo(() => (template?.steps ? scaleToTarget(template.steps, targetMin, scaleMode) : []), [template, targetMin, scaleMode]);

  const scaledTotalMin = Math.round(calcTotalSec(scaledSteps) / 60);

  if (!template) return null;

  const handleSubmit = () => {
    if (!date) return;
    createEntry.mutate(
      {
        workoutTemplateId: template.id,
        date,
        durationMin: scaledTotalMin, // what the scaled steps last, not the slider (TSS follows on the server)
        scaledSteps,
        notes: `${t('addToCalendar.notesPrefix')}: ${scaleMode}`,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ pb: 1 }}>{t('addToCalendar.title', { name: template.name })}</DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ mt: 1 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{
            alignItems: "flex-start"
          }}>
            <TextField
              label={t('addToCalendar.dateLabel')}
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              sx={{ minWidth: 180 }}
              slotProps={{
                inputLabel: { shrink: true }
              }}
            />
            <TextField
              label={t('addToCalendar.durationLabel')}
              type="number"
              value={targetMin}
              onChange={(e) => setTargetMin(Math.max(1, Number(e.target.value)))}
              sx={{ width: 180 }}
              slotProps={{
                htmlInput: { min: 1 }
              }}
            />
          </Stack>

          <Box>
            <Typography color="text.secondary"
              variant="caption"
              sx={{ mb: 0.5,
                display: 'block' }}>
              {t('addToCalendar.scaleModeLabel')}
            </Typography>
            <ToggleGroup ariaLabel={t('addToCalendar.scaleModeLabel')} value={scaleMode} onChange={(value) => setScaleMode(value as ScaleMode)} items={[
              { value: 'PROPORTIONAL', label: t('addToCalendar.scaleModes.proportional') },
              { value: 'EXTEND_RECOVERY', label: t('addToCalendar.scaleModes.extendRecovery') },
              { value: 'ADD_INTERVALS', label: t('addToCalendar.scaleModes.addIntervals') },
            ]} />
          </Box>

          <Divider />

          <Box>
            <Typography color="text.secondary"
              variant="body2"
              sx={{ mb: 1 }}>
              {t('addToCalendar.previewLabel', { minutes: scaledTotalMin })}
            </Typography>
            <WorkoutPowerChart steps={scaledSteps} />
          </Box>

          {!!createEntry.isError && <Alert severity="error">{t('addToCalendar.error')}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">
          {common('common.cancel')}
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          disabled={!date || createEntry.isPending}
        >
          {createEntry.isPending ? t('addToCalendar.submitting') : t('addToCalendar.submit')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
