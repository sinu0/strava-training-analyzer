import { useCallback, useEffect, useRef } from 'react';

import type { WorkoutExecution } from '@/types/training';

import type { WorkoutAction } from './useWorkoutExecution';

/** Pedalling this long resumes a ride the clock paused by itself. */
export const RESUME_AFTER_MS = 3_000;
/** No power (stopped or link lost) this long pauses a running ride. */
export const PAUSE_AFTER_MS = 5_000;
/** Below this the rider counts as stopped: a trainer may report a few watts while the flywheel spins down. */
export const PEDALLING_MIN_WATTS = 10;

export interface PedalInput {
  status: WorkoutExecution['status'];
  /** The current pause was made by this rule (or by the start), not by the rider. */
  autoPaused: boolean;
  enabled: boolean;
  /** A trainer or power pedals are paired (in any link state); without one the clock is manual. */
  trainerAttached: boolean;
  /** 3 s power, null when the trainer sends nothing. */
  powerWatts: number | null;
  nowMs: number;
}

export interface PedalTrack {
  pedalling: boolean;
  status: WorkoutExecution['status'];
  since: number;
}

/** Clock follows the pedals: what to send now, if anything. Pure; the track carries how long the current state held. */
export function pedalClock(track: PedalTrack | null, input: PedalInput): { track: PedalTrack; action: 'PAUSE' | 'RESUME' | null } {
  const pedalling = input.powerWatts != null && input.powerWatts >= PEDALLING_MIN_WATTS;
  // a status change restarts the wait too: a rider who pressed resume gets the full 5 s to start pedalling
  const next = track && track.pedalling === pedalling && track.status === input.status
    ? track : { pedalling, status: input.status, since: input.nowMs };
  if (!input.enabled || !input.trainerAttached) return { track: next, action: null };
  const held = input.nowMs - next.since;
  if (input.status === 'RUNNING' && !pedalling && held >= PAUSE_AFTER_MS) return { track: next, action: 'PAUSE' };
  if (input.status === 'PAUSED' && input.autoPaused && pedalling && held >= RESUME_AFTER_MS) return { track: next, action: 'RESUME' };
  return { track: next, action: null };
}

const autoKey = (executionId: string) => `workout-auto-paused:${executionId}`;

function setAutoPaused(executionId: string, value: boolean) {
  try {
    if (value) localStorage.setItem(autoKey(executionId), '1');
    else localStorage.removeItem(autoKey(executionId));
  } catch { /* without storage a pause after reload counts as the rider's */ }
}

function isAutoPaused(executionId: string) {
  try { return localStorage.getItem(autoKey(executionId)) === '1'; } catch { return false; }
}

/** A new execution starts paused; this marks that pause as the clock's, so pedalling starts the ride. */
export const markAutoPaused = (executionId: string) => setAutoPaused(executionId, true);

interface PedalClockOptions {
  powerWatts: number | null;
  trainerAttached: boolean;
  enabled: boolean;
  sendAction(type: WorkoutAction, delta?: number): void;
}

/**
 * Pauses and resumes the ride with the pedals (`pedalClock`), evaluated on every render — trainer readings and the
 * runner's reconcile re-render the player. Returns the rider's action handler: a manual pause or resume is never undone.
 */
export function usePedalClock(execution: WorkoutExecution | null, { powerWatts, trainerAttached, enabled, sendAction }: PedalClockOptions) {
  const track = useRef<PedalTrack | null>(null);
  const id = execution?.id;
  const status = execution?.status;

  useEffect(() => {
    if (!id) return;
    // a finished ride must not leave its marker behind
    if (status === 'COMPLETED' || status === 'ABORTED') { setAutoPaused(id, false); return; }
    if (status !== 'RUNNING' && status !== 'PAUSED') return;
    const result = pedalClock(track.current, {
      status, autoPaused: isAutoPaused(id), enabled, trainerAttached, powerWatts, nowMs: Date.now(),
    });
    track.current = result.track;
    if (!result.action) return;
    setAutoPaused(id, result.action === 'PAUSE');
    sendAction(result.action);
  });

  return useCallback((type: WorkoutAction, delta?: number) => {
    if (id && (type === 'PAUSE' || type === 'RESUME')) setAutoPaused(id, false);
    sendAction(type, delta);
  }, [id, sendAction]);
}
