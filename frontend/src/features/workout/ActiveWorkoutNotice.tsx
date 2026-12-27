import { Alert, Button, Stack, Typography } from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import ConfirmDialog from '@/components/common/ConfirmDialog';
import { getLocale } from '@/i18n';
import type { WorkoutExecution } from '@/types/training';

import { heldElsewhere } from './deviceIdentity';
import { workoutMessages } from './messages';
import { endExecution, takeOverExecution } from './workoutApi';

/** A player reports every 5 s, once a minute from a hidden tab. */
const SEEN_NOW_MS = 90_000;

function seenAgo(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  const relative = new Intl.RelativeTimeFormat(getLocale(), { numeric: 'always' });
  if (minutes < 60) return relative.format(-minutes, 'minute');
  return minutes < 48 * 60 ? relative.format(-Math.round(minutes / 60), 'hour') : relative.format(-Math.round(minutes / 1440), 'day');
}

export interface ActiveWorkoutNoticeProps {
  /** The unfinished workout that blocks this screen. */
  execution: WorkoutExecution;
  /** This device holds the workout now (or nobody else does): open the player. */
  onOpen: (execution: WorkoutExecution) => void;
  onEnded: (execution: WorkoutExecution) => void;
}

/** Says which device holds the active workout and lets the rider take it over or end it from here. */
export default function ActiveWorkoutNotice({ execution, onOpen, onEnded }: ActiveWorkoutNoticeProps) {
  const t = workoutMessages.useT();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const elsewhere = heldElsewhere(execution);
  const takeOver = useMutation({ mutationFn: () => takeOverExecution(execution.id), onSuccess: onOpen });
  const end = useMutation({ mutationFn: () => endExecution(execution), onSuccess: onEnded });
  const busy = takeOver.isPending || end.isPending;

  const seenMs = execution.deviceSeenAt ? Date.now() - new Date(execution.deviceSeenAt).getTime() : null;
  const seen = seenMs == null ? null : seenMs < SEEN_NOW_MS ? t('activeWorkout.seenNow') : t('activeWorkout.seenAgo', { ago: seenAgo(seenMs) });
  const place = elsewhere ? t('activeWorkout.onDevice', { device: execution.deviceName || t('activeWorkout.unknownDevice') })
    : execution.deviceId ? t('activeWorkout.onThisDevice') : t('activeWorkout.noDevice');

  return (
    <Alert severity="info">
      <Stack spacing={1.5} sx={{ alignItems: 'flex-start' }}>
        <div>
          <Typography variant="subtitle2" component="p">{t('activeWorkout.title', { name: execution.workoutNameSnapshot ?? '' })}</Typography>
          <Typography variant="body2">{[place, elsewhere ? seen : null].filter(Boolean).join(' · ')}</Typography>
          {elsewhere ? <Typography variant="body2" sx={{ mt: 0.5 }}>{t('activeWorkout.takeOverHint')}</Typography> : null}
        </div>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button variant="contained" disabled={busy} onClick={() => (elsewhere ? takeOver.mutate() : onOpen(execution))} sx={{ minHeight: 44 }}>
            {elsewhere ? t('activeWorkout.takeOver') : t('activeWorkout.open')}
          </Button>
          <Button color="error" disabled={busy} onClick={() => setConfirmEnd(true)} sx={{ minHeight: 44 }}>{t('activeWorkout.end')}</Button>
        </Stack>
      </Stack>
      <ConfirmDialog
        open={confirmEnd}
        title={t('activeWorkout.endTitle')}
        message={t('activeWorkout.endMessage')}
        confirmLabel={t('activeWorkout.end')}
        onConfirm={() => { setConfirmEnd(false); end.mutate(); }}
        onClose={() => setConfirmEnd(false)}
      />
    </Alert>
  );
}
