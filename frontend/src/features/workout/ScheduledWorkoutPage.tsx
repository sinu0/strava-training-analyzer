import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import ConfirmDialog from '@/components/common/ConfirmDialog';
import ItemError from '@/components/common/ItemError';
import PwaCapabilityBanner from '@/pwa/PwaCapabilityBanner';
import { LoadingState, Page } from '@/ui';

import ActiveWorkoutNotice from './ActiveWorkoutNotice';
import { workoutMessages } from './messages';
import { buildScheduledWorkoutModel } from './scheduledWorkoutModel';
import ScheduledWorkoutView from './ScheduledWorkoutView';
import { deliveryCapabilities, getActiveExecution, getScheduledWorkout, scheduledExportUrl, startExecution } from './workoutApi';

/** Adapter of the scheduled workout: plan, active execution and delivery capabilities in, `ScheduledWorkoutView` props out. */
export default function ScheduledWorkoutPage() {
  const t = workoutMessages.useT();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const workout = useQuery({ queryKey: ['scheduled-workout', id], queryFn: () => getScheduledWorkout(id), enabled: !!id });
  const queryClient = useQueryClient();
  // always fresh: which device holds the workout, and since when it is silent, changes while the app stays open
  const active = useQuery({ queryKey: ['active-workout-execution'], queryFn: getActiveExecution, staleTime: 0 });
  const [confirmRestart, setConfirmRestart] = useState(false);
  const capabilities = useQuery({ queryKey: ['workout-delivery-capabilities'], queryFn: deliveryCapabilities });
  const start = useMutation({
    mutationFn: async () => {
      const keyStorage = `workout-start-key:${id}`;
      const newKey = () => {
        const key = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`;
        localStorage.setItem(keyStorage, key);
        return key;
      };
      const started = await startExecution(id, localStorage.getItem(keyStorage) ?? newKey());
      // the key of a run that ended meanwhile (from another device) brings that run back: start a new one
      return started.status === 'COMPLETED' || started.status === 'ABORTED' ? startExecution(id, newKey()) : started;
    },
    onSuccess: execution => navigate(`/workout/${execution.id}`),
    onError: () => void active.refetch(),
  });

  if (workout.isLoading) return <LoadingState message={t('scheduled.loading')} />;
  if (!workout.data) {
    return <ItemError error={workout.error} missingTitle={t('scheduled.notFoundTitle')} backTo="/training" backLabel={t('backToPlan')} onRetry={() => void workout.refetch()} />;
  }
  const plan = workout.data;
  const model = buildScheduledWorkoutModel({ plan, active: active.data, capabilities: capabilities.data, t });
  // a mistaken tap on a done workout used to start a throwaway run
  const alreadyDone = plan.status === 'COMPLETED' || plan.status === 'PARTIAL' || plan.actualActivityId != null;

  return (
    <Page maxWidth={1200}>
      <ScheduledWorkoutView
        model={model}
        onStart={() => {
          if (model.resumeExecutionId) navigate(`/workout/${model.resumeExecutionId}`);
          else if (alreadyDone) setConfirmRestart(true);
          else start.mutate();
        }}
        starting={start.isPending}
        startFailed={start.isError}
        fitUrl={scheduledExportUrl(plan.id, 'fit')}
        zwoUrl={scheduledExportUrl(plan.id, 'zwo')}
        activeNotice={model.blocked && active.data ? (
          <ActiveWorkoutNotice
            execution={active.data}
            onOpen={(execution) => navigate(`/workout/${execution.id}`)}
            onEnded={() => {
              queryClient.setQueryData(['active-workout-execution'], null);
              void workout.refetch();
            }}
          />
        ) : null}
        banner={<PwaCapabilityBanner />}
      />
      <ConfirmDialog
        open={confirmRestart}
        title={t('scheduled.restartTitle')}
        message={t('scheduled.restartMessage')}
        confirmLabel={t('scheduled.restartAction')}
        onConfirm={() => {
          setConfirmRestart(false);
          start.mutate();
        }}
        onClose={() => setConfirmRestart(false)}
      />
    </Page>
  );
}
