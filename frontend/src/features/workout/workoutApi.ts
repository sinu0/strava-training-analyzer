import axios from 'axios';

import apiClient from '@/api/client';
import { getSelectedLanguage } from '@/i18n';
import type { TrainingPlan, WorkoutDeliveryCapability, WorkoutExecution } from '@/types/training';
import { isRetryableApiError } from '@/utils/errorHandling';

import { deviceId, deviceName } from './deviceIdentity';
import {
  clearActiveExecution,
  enqueueWorkoutMutation,
  loadActiveExecution,
  queuedWorkoutMutations,
  removeQueuedWorkoutMutation,
  saveActiveExecution,
} from './offlineStore';
import { markAutoPaused } from './pedalClock';
import { isRampTest } from './rampTest';
import { startRecordingApart } from './recording/rideRecorder';
import { finishCompletes } from './workoutRunner';

function isTransportUnavailable(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return axios.isAxiosError(error) && !axios.isCancel(error) && !error.response;
}

/** No network or a 5xx (backend restarting): the action is kept and sent later. */
function isWorthRetrying(error: unknown): boolean {
  return isTransportUnavailable(error) || (isRetryableApiError(error) && !axios.isCancel(error));
}

async function pendingMutations(): Promise<number> {
  try {
    return (await queuedWorkoutMutations()).length;
  } catch {
    return 0;
  }
}

export async function getScheduledWorkout(id: string): Promise<TrainingPlan> {
  return (await apiClient.get<TrainingPlan>(`/v2/workouts/scheduled/${id}`)).data;
}

export async function getActiveExecution(): Promise<WorkoutExecution | null> {
  const response = await apiClient.get<WorkoutExecution>('/v2/workouts/executions/active');
  return response.status === 204 || !response.data ? null : response.data;
}

export async function getExecution(id: string): Promise<WorkoutExecution> {
  return (await apiClient.get<WorkoutExecution>(`/v2/workouts/executions/${id}`)).data;
}

export async function startExecution(planId: string, idempotencyKey: string): Promise<WorkoutExecution> {
  const { data } = await apiClient.post<WorkoutExecution>(`/v2/workouts/scheduled/${planId}/executions/start`, {
    idempotencyKey,
    occurredAt: new Date().toISOString(),
    deliveryMethod: 'ON_DEVICE',
  });
  await saveActiveExecution(data);
  if (data.status !== 'RUNNING') return data;
  // start paused: devices are paired in the cockpit, and pedalling starts the clock (pedalClock)
  markAutoPaused(data.id);
  const paused = await sendExecutionMutation(data.id, 'events', {
    type: 'PAUSE', idempotencyKey: `${idempotencyKey}:pause`, occurredAt: new Date().toISOString(),
  });
  return paused ?? data;
}

/** Heartbeat of this device's player, or a takeover; the answer names the device that holds the workout now. */
export async function claimExecution(executionId: string, takeover = false): Promise<WorkoutExecution> {
  return (await apiClient.post<WorkoutExecution>(`/v2/workouts/executions/${executionId}/claim`, {
    deviceId: deviceId(), deviceName: await deviceName(), takeover,
  }, { skipErrorNotification: !takeover })).data;
}

/** Takes the workout from the device that holds it. Like a new ride it waits paused: devices are paired here first. */
export async function takeOverExecution(executionId: string): Promise<WorkoutExecution> {
  const data = await claimExecution(executionId, true);
  if (data.status !== 'RUNNING' && data.status !== 'PAUSED') return data;
  startRecordingApart(executionId);
  markAutoPaused(executionId);
  await saveActiveExecution(data);
  if (data.status === 'PAUSED') return data;
  return await sendExecutionMutation(executionId, 'events', {
    type: 'PAUSE', idempotencyKey: `takeover-${Date.now()}-${deviceId()}`, occurredAt: new Date().toISOString(),
  }) ?? data;
}

/** Ends the active workout from any screen, whichever device holds it: sent without a device id, never queued. */
export async function endExecution(execution: WorkoutExecution): Promise<WorkoutExecution> {
  const completes = finishCompletes(execution) || isRampTest(execution.workoutNameSnapshot);
  const { data } = await apiClient.post<WorkoutExecution>(`/v2/workouts/executions/${execution.id}/${completes ? 'complete' : 'abort'}`, {
    idempotencyKey: `end-${execution.id}`, occurredAt: new Date().toISOString(),
  });
  if ((await loadActiveExecution())?.id === execution.id) await clearActiveExecution();
  return data;
}

export async function deliveryCapabilities(): Promise<WorkoutDeliveryCapability[]> {
  return (await apiClient.get<WorkoutDeliveryCapability[]>('/v2/workouts/delivery-capabilities')).data;
}

export async function sendExecutionMutation(
  executionId: string,
  suffix: string,
  fields: Record<string, unknown>,
  method: 'POST' | 'PUT' = 'POST',
): Promise<WorkoutExecution | null> {
  // names the sender: the server refuses a ride action from a device that lost the workout, also a late queued one
  const body = method === 'POST' ? { ...fields, deviceId: deviceId() } : fields;
  const url = `/v2/workouts/executions/${executionId}/${suffix}`;
  const queueId = String(body.idempotencyKey ?? `${method}:${url}:${JSON.stringify(body)}`);
  const queue = () => enqueueWorkoutMutation({ id: queueId, url, method, body, createdAt: new Date().toISOString() });
  // keep the event order: while older actions wait in the queue, this one waits behind them
  if (await pendingMutations() > 0) {
    await flushWorkoutQueue();
    if (await pendingMutations() > 0) {
      await queue();
      return null;
    }
  }
  try {
    const response = method === 'POST'
      ? await apiClient.post<WorkoutExecution>(url, body)
      : await apiClient.put<WorkoutExecution>(url, body);
    await saveActiveExecution(response.data);
    return response.data;
  } catch (error) {
    if (isWorthRetrying(error)) {
      await queue();
      return null;
    }
    throw error;
  }
}

export async function flushWorkoutQueue(): Promise<number> {
  if (!navigator.onLine) return 0;
  let completed = 0;
  for (const mutation of await queuedWorkoutMutations()) {
    try {
      const response = mutation.method === 'POST'
        ? await apiClient.post<WorkoutExecution>(mutation.url, mutation.body)
        : await apiClient.put<WorkoutExecution>(mutation.url, mutation.body);
      await saveActiveExecution(response.data);
      await removeQueuedWorkoutMutation(mutation.id);
      completed += 1;
    } catch (error) {
      if (isWorthRetrying(error)) break;
      // rejected for good (4xx, e.g. a conflicting state): drop it so it does not block the rest
      await removeQueuedWorkoutMutation(mutation.id);
    }
  }
  return completed;
}

export function scheduledExportUrl(planId: string, format: 'fit' | 'zwo'): string {
  // a plain link: the browser would send its own language instead of the app's
  return `/api/v2/workouts/scheduled/${planId}/export/${format}?lang=${getSelectedLanguage()}`;
}

/** Uploads one recorded chunk; the server stores it idempotently by chunk index. */
export async function uploadRideSamples(executionId: string, chunkIndex: number, samples: unknown[]): Promise<void> {
  await apiClient.post(`/v2/workouts/executions/${executionId}/samples`, { chunkIndex, samples });
}

export function activityFitUrl(executionId: string): string {
  return `/api/v2/workouts/executions/${executionId}/export/activity.fit`;
}
