import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ post: vi.fn(), put: vi.fn() }));
const store = vi.hoisted(() => ({ enqueue: vi.fn(), save: vi.fn(), queued: vi.fn(), remove: vi.fn() }));

vi.mock('@/api/client', () => ({ default: api }));
vi.mock('../offlineStore', () => ({
  enqueueWorkoutMutation: store.enqueue,
  saveActiveExecution: store.save,
  queuedWorkoutMutations: store.queued,
  removeQueuedWorkoutMutation: store.remove,
}));

import { flushWorkoutQueue, sendExecutionMutation, startExecution } from '../workoutApi';

const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, response: { status } });
const queued = (id: string) => ({ id, url: `/v2/workouts/executions/execution-1/events`, method: 'POST' as const, body: { idempotencyKey: id }, createdAt: '2026-11-11T10:00:00Z' });

describe('workout API offline mutations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.enqueue.mockResolvedValue(undefined);
    store.remove.mockResolvedValue(undefined);
    store.queued.mockResolvedValue([]);
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('queues a network failure even when navigator.onLine is stale', async () => {
    api.post.mockRejectedValue(Object.assign(new Error('Network Error'), {
      code: 'ERR_NETWORK', isAxiosError: true, request: {},
    }));

    await expect(sendExecutionMutation('execution-1', 'events', {
      type: 'PAUSE', idempotencyKey: 'event-1',
    })).resolves.toBeNull();

    expect(store.enqueue).toHaveBeenCalledWith(expect.objectContaining({
      id: 'event-1', url: '/v2/workouts/executions/execution-1/events', method: 'POST',
    }));
  });

  it('does not queue an HTTP error returned by the server', async () => {
    const error = Object.assign(new Error('Bad request'), {
      isAxiosError: true, response: { status: 400 },
    });
    api.post.mockRejectedValue(error);

    await expect(sendExecutionMutation('execution-1', 'events', {
      type: 'PAUSE', idempotencyKey: 'event-2',
    })).rejects.toBe(error);
    expect(store.enqueue).not.toHaveBeenCalled();
  });

  it('queues a 5xx so a backend restart during the ride does not lose the action', async () => {
    api.post.mockRejectedValue(httpError(502));

    await expect(sendExecutionMutation('execution-1', 'events', {
      type: 'PAUSE', idempotencyKey: 'event-3',
    })).resolves.toBeNull();
    expect(store.enqueue).toHaveBeenCalledWith(expect.objectContaining({ id: 'event-3' }));
  });

  it('keeps order: a new action waits behind actions the server has not accepted yet', async () => {
    store.queued.mockResolvedValue([queued('event-old')]);
    api.post.mockRejectedValueOnce(httpError(503));

    await expect(sendExecutionMutation('execution-1', 'events', {
      type: 'RESUME', idempotencyKey: 'event-new',
    })).resolves.toBeNull();
    expect(api.post).toHaveBeenCalledTimes(1); // only the flush attempt of the old one
    expect(store.enqueue).toHaveBeenCalledWith(expect.objectContaining({ id: 'event-new' }));
  });
});

describe('workout API queue flush', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.remove.mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('drops an action the server rejected (4xx) and sends the rest', async () => {
    store.queued.mockResolvedValue([queued('rejected'), queued('ok')]);
    api.post.mockRejectedValueOnce(httpError(409)).mockResolvedValueOnce({ data: { id: 'execution-1' } });

    await expect(flushWorkoutQueue()).resolves.toBe(1);
    expect(store.remove).toHaveBeenCalledWith('rejected');
    expect(store.remove).toHaveBeenCalledWith('ok');
  });

  it('stops on a 5xx and keeps everything for the next flush', async () => {
    store.queued.mockResolvedValue([queued('first'), queued('second')]);
    api.post.mockRejectedValueOnce(httpError(503));

    await expect(flushWorkoutQueue()).resolves.toBe(0);
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(store.remove).not.toHaveBeenCalled();
  });
});

describe('workout API start', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    store.queued.mockResolvedValue([]);
    store.save.mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('starts paused: the clock waits for the rider to pedal (pause marked as automatic)', async () => {
    api.post
      .mockResolvedValueOnce({ data: { id: 'execution-1', status: 'RUNNING' } })
      .mockResolvedValueOnce({ data: { id: 'execution-1', status: 'PAUSED' } });

    await expect(startExecution('plan-1', 'start-1')).resolves.toMatchObject({ status: 'PAUSED' });
    expect(api.post).toHaveBeenLastCalledWith('/v2/workouts/executions/execution-1/events', expect.objectContaining({ type: 'PAUSE', idempotencyKey: 'start-1:pause' }));
    expect(localStorage.getItem('workout-auto-paused:execution-1')).toBe('1');
  });
});
