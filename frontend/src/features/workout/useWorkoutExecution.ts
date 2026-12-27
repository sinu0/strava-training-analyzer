import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { WorkoutExecution } from '@/types/training';

import { heldElsewhere } from './deviceIdentity';
import { acquireExecutionLock, clearActiveExecution, loadActiveExecution, saveActiveExecution } from './offlineStore';
import { claimExecution, flushWorkoutQueue, getActiveExecution, getExecution, sendExecutionMutation } from './workoutApi';
import { createMonotonicClock, reconcileWorkout, workoutReducer } from './workoutRunner';

type WakeSentinel = { release: () => Promise<void>; released?: boolean };
type WakeNavigator = Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeSentinel> } };

/** How often this player tells the server it holds the workout, and learns that another device took it. */
const CLAIM_MS = 5_000;

export type WorkoutAction = 'PAUSE' | 'RESUME' | 'SKIP_STEP' | 'PREVIOUS_STEP' | 'INTENSITY';
export type WakeMode = 'ACTIVE' | 'FALLBACK' | 'OFF';

/**
 * Durable workout execution: restores from device or server, reconciles the
 * clock, persists offline, keeps the screen awake and syncs rider actions.
 */
/** `controlMode` is read when the ride ends: set when the trainer followed the pulse or a route instead of power targets (no power compliance). */
export function useWorkoutExecution(executionId: string, controlMode?: () => 'hr' | 'route' | undefined) {
  const monotonicNow = useMemo(() => createMonotonicClock(), []);
  const [current, setExecution] = useState<WorkoutExecution | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [saving, setSaving] = useState(false);
  const [locked, setLocked] = useState(false);
  const [takenBy, setTakenBy] = useState<WorkoutExecution | null>(null);
  // without control this player has no workout: the clock, the trainer, the recording and the finish all stop
  const execution = loading || locked || takenBy ? null : current;
  const [wakeMode, setWakeMode] = useState<WakeMode>('OFF');
  const persistedBucket = useRef('');
  const finalized = useRef(false);
  // one mutation at a time: a slow PAUSE overtaken by RESUME was rejected (409) and dropped, the server stayed paused
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const queued = useRef(0);
  // actions in flight (queued or sending): `saving` clears only when the last one is done
  const pending = useRef(0);
  const track = useCallback(<T,>(work: Promise<T>) => {
    pending.current += 1;
    setSaving(true);
    return work.finally(() => {
      pending.current -= 1;
      if (pending.current === 0) setSaving(false);
    });
  }, []);
  const enqueue = useCallback((send: () => Promise<WorkoutExecution | null | undefined>) => {
    queued.current += 1;
    const next = queue.current.then(send).then((server) => {
      // only the newest answer may replace the local state; an older one would undo the actions sent after it
      if (server && queued.current === 1) setExecution(server);
    }).finally(() => {
      queued.current -= 1;
    });
    queue.current = next.catch(() => undefined);
    return next;
  }, []);
  const finishTapped = useRef(false);
  const controlModeRef = useRef(controlMode);
  controlModeRef.current = controlMode;
  const activeExecutionId = execution?.id;
  const executionStatus = execution?.status;

  useEffect(() => {
    let active = true;
    void (async () => {
      let restored: WorkoutExecution | null = null;
      try {
        const local = await loadActiveExecution();
        if (local?.id === executionId) {
          restored = reconcileWorkout(local, Date.now());
          if (active) setExecution(restored);
        }
      } catch {
        // A server copy can still recover execution when local persistence is unavailable.
      }
      if (navigator.onLine) {
        try {
          // offline actions first, otherwise the server copy below is older than what the rider did
          await flushWorkoutQueue();
          const activeServer = await getActiveExecution();
          const server = activeServer?.id === executionId ? activeServer : await getExecution(executionId ?? '');
          if (server?.id === executionId) {
            restored = server;
            if (active) setExecution(restored);
            await saveActiveExecution(server);
            const claimed = await claimExecution(server.id).catch(() => null);
            if (heldElsewhere(claimed)) {
              if (active) setTakenBy(claimed);
              await clearActiveExecution();
            }
          }
        } catch {
          if (active) setOnline(false);
        }
      }
      if (active && !restored) setLoadError(true);
      if (active) setLoading(false);
    })();
    return () => { active = false; };
  }, [executionId]);

  useEffect(() => {
    if (!activeExecutionId) return;
    const release = acquireExecutionLock(activeExecutionId, () => setLocked(true));
    if (!release) {
      setLocked(true);
      return;
    }
    return release;
  }, [activeExecutionId]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void track(flushWorkoutQueue());
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [track]);

  const claimedAt = useRef(0);
  const claim = useCallback(async () => {
    if (!navigator.onLine) return;
    claimedAt.current = Date.now();
    const server = await claimExecution(executionId).catch(() => null);
    if (!server) return; // no answer: the ride goes on
    if (heldElsewhere(server)) {
      setTakenBy(server);
      await clearActiveExecution();
    } else if (server.status === 'COMPLETED' || server.status === 'ABORTED') {
      setExecution(server); // ended from another screen
    }
  }, [executionId]);
  const holding = executionStatus === 'RUNNING' || executionStatus === 'PAUSED';
  useEffect(() => {
    if (!holding) return;
    const timer = window.setInterval(() => void claim(), CLAIM_MS);
    return () => window.clearInterval(timer);
  }, [holding, claim]);

  const reconcile = useCallback(() => {
    // trainer readings call this also in a hidden tab, where the claim timer is throttled
    if (Date.now() - claimedAt.current > 2 * CLAIM_MS) void claim();
    setExecution((current) => (current?.status === 'RUNNING' ? reconcileWorkout(current, monotonicNow()) : current));
  }, [monotonicNow, claim]);

  useEffect(() => {
    if (executionStatus !== 'RUNNING') return;
    const timer = window.setInterval(reconcile, 250);
    return () => window.clearInterval(timer);
  }, [executionStatus, reconcile]);

  useEffect(() => {
    if (!execution) return;
    // a skip, step back or intensity change is stored at once, not at the next 10 s of riding
    const bucket = [Math.floor(execution.workoutElapsedMs / 10_000), execution.currentStepIndex, execution.intensityAdjustmentPct,
      execution.skippedStepIndexes.length, execution.repeatedStepIndexes.length].join(':');
    if (bucket !== persistedBucket.current || execution.status !== 'RUNNING') {
      persistedBucket.current = bucket;
      void saveActiveExecution(execution);
    }
  }, [execution]);

  useEffect(() => {
    if (!execution || (execution.status !== 'COMPLETED' && execution.status !== 'ABORTED') || finalized.current) return;
    finalized.current = true;
    const key = localStorage.getItem(`workout-finish-key:${execution.id}`)
      ?? (globalThis.crypto?.randomUUID?.() ?? `finish-${Date.now()}`);
    localStorage.setItem(`workout-finish-key:${execution.id}`, key);
    void track(enqueue(async () => {
      if (execution.status === 'COMPLETED' && !finishTapped.current && navigator.onLine) {
        try {
          await flushWorkoutQueue();
          const server = await getExecution(execution.id);
          // this device's timer ran out while another device paused the ride: follow the server, do not end it early
          if (server.status === 'PAUSED') {
            finalized.current = false;
            return server;
          }
        } catch {
          // no answer: send as usual, the offline queue keeps it
        }
      }
      return sendExecutionMutation(execution.id, execution.status === 'ABORTED' ? 'abort' : 'complete', {
        idempotencyKey: key, occurredAt: execution.finishedAt ?? new Date().toISOString(), controlMode: controlModeRef.current?.(),
      });
    }));
  }, [execution, enqueue, track]);

  // `holding` counts a pause too: rides start paused until the pedals turn, and pairing or a spin-down must not let the screen sleep
  useEffect(() => {
    let sentinel: WakeSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      if (!holding) return;
      try {
        const wakeLock = (navigator as WakeNavigator).wakeLock;
        if (!wakeLock) {
          setWakeMode('FALLBACK');
          return;
        }
        const lock = await wakeLock.request('screen');
        // the request resolved after cleanup: nobody owns this lock, release it
        if (cancelled) { void lock.release(); return; }
        sentinel = lock;
        setWakeMode('ACTIVE');
      } catch {
        if (!cancelled) setWakeMode('FALLBACK');
      }
    };
    const visibility = () => {
      // browsers release the lock when the page is hidden; the old sentinel stays non-null
      if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) void request();
    };
    void request();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', visibility);
      void sentinel?.release();
      setWakeMode('OFF');
    };
  }, [holding]);

  const sendAction = useCallback((type: WorkoutAction, delta?: number) => {
    if (!execution) return;
    const nowMs = monotonicNow();
    const localType = type === 'SKIP_STEP' ? 'SKIP' : type === 'PREVIOUS_STEP' ? 'PREVIOUS' : type;
    const local = workoutReducer(execution, localType === 'INTENSITY'
      ? { type: 'INTENSITY', nowMs, deltaPct: delta ?? 0 }
      : { type: localType, nowMs } as Parameters<typeof workoutReducer>[1]);
    setExecution(local);
    const key = globalThis.crypto?.randomUUID?.() ?? `event-${Date.now()}-${type}`;
    void track(enqueue(() => sendExecutionMutation(execution.id, 'events', {
      type, idempotencyKey: key, occurredAt: new Date(nowMs).toISOString(),
      ...(delta != null ? { intensityDeltaPct: delta } : {}),
    })));
  }, [execution, monotonicNow, enqueue, track]);

  const abort = useCallback(() => {
    finishTapped.current = true;
    setExecution((current) => (current ? workoutReducer(current, { type: 'ABORT', nowMs: monotonicNow() }) : current));
  }, [monotonicNow]);

  const complete = useCallback(() => {
    finishTapped.current = true;
    setExecution((current) => (current ? workoutReducer(current, { type: 'COMPLETE', nowMs: monotonicNow() }) : current));
  }, [monotonicNow]);

  return { execution, setExecution, loading, loadError, locked, takenBy, online, saving, setSaving, wakeMode, sendAction, abort, complete, reconcile };
}
