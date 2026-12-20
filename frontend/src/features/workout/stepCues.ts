import { useEffect, useRef } from 'react';

import type { WorkoutExecution } from '@/types/training';

const COUNTDOWN_SEC = 3;
const BEEP_HZ = 880;
const GO_HZ = 1320;
const BEEP_S = 0.15;
const GO_S = 0.45;

/** 3, 2, 1 in the last seconds of a running timed step; null otherwise. Drives the beeps and the step-block flash. */
export function countdownBeat(execution: WorkoutExecution): number | null {
  if (execution.status !== 'RUNNING') return null;
  const step = execution.stepsSnapshot[execution.currentStepIndex];
  if (!step?.durationSec || step.durationType === 'OPEN' || step.durationType === 'LAP_BUTTON') return null;
  const remainingMs = step.durationSec * 1000 - execution.stepElapsedMs;
  return remainingMs > 0 && remainingMs <= COUNTDOWN_SEC * 1000 ? Math.ceil(remainingMs / 1000) : null;
}

let context: AudioContext | null = null;

/** One short tone on the shared AudioContext (browsers cap how many may exist); `volume` 0–1. */
export function playTone(volume: number, long = false) {
  if (volume <= 0) return;
  try {
    context ??= new window.AudioContext();
    if (context.state === 'suspended') void context.resume();
    const at = context.currentTime;
    const seconds = long ? GO_S : BEEP_S;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = long ? GO_HZ : BEEP_HZ;
    // quick fade-out: no click at the end, still sharp enough to hear over a fan or a film
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + seconds);
  } catch {
    // vibration and the flashing step block remain when audio is blocked
  }
}

/** Beeps 3-2-1 before a step ends and a higher tone when the next step starts. */
export function useStepCues(execution: WorkoutExecution | null, volume: number) {
  const played = useRef('');
  const stepIndex = useRef<number | null>(null);

  useEffect(() => {
    if (!execution) return;
    const index = execution.currentStepIndex;
    const changed = stepIndex.current != null && stepIndex.current !== index;
    stepIndex.current = index;
    if (changed && execution.status === 'RUNNING') playTone(volume, true);
    const beat = countdownBeat(execution);
    const key = `${index}:${beat}`;
    if (beat == null || played.current === key) return;
    played.current = key;
    if (beat === COUNTDOWN_SEC) navigator.vibrate?.([120, 80, 120]);
    playTone(volume);
  }, [execution, volume]);
}
