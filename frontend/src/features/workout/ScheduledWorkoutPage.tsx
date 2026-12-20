import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';

import PwaCapabilityBanner from '@/components/PwaCapabilityBanner';
import { ErrorState, LoadingState, Page } from '@/ui';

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
  const active = useQuery({ queryKey: ['active-workout-execution'], queryFn: getActiveExecution });
  const capabilities = useQuery({ queryKey: ['workout-delivery-capabilities'], queryFn: deliveryCapabilities });
  const start = useMutation({
    mutationFn: async () => {
      const keyStorage = `workout-start-key:${id}`;
      const key = localStorage.getItem(keyStorage) ?? (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`);
      localStorage.setItem(keyStorage, key);
      return startExecution(id, key);
    },
    onSuccess: execution => navigate(`/workout/${execution.id}`),
    onError: () => void active.refetch(),
  });

  if (workout.isLoading) return <LoadingState message={t('scheduled.loading')} />;
  if (workout.isError || !workout.data) {
    return <ErrorState title={t('scheduled.loadErrorTitle')} message={t('scheduled.loadErrorMessage')} onRetry={() => void workout.refetch()} />;
  }
  const plan = workout.data;
  const model = buildScheduledWorkoutModel({ plan, active: active.data, capabilities: capabilities.data, t });

  return (
    <Page maxWidth={1200}>
      <ScheduledWorkoutView
        model={model}
        onStart={() => (model.resumeExecutionId ? navigate(`/workout/${model.resumeExecutionId}`) : start.mutate())}
        starting={start.isPending}
        startFailed={start.isError}
        fitUrl={scheduledExportUrl(plan.id, 'fit')}
        zwoUrl={scheduledExportUrl(plan.id, 'zwo')}
        banner={<PwaCapabilityBanner />}
      />
    </Page>
  );
}
