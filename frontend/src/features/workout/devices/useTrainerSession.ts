import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { WorkoutExecution } from '@/types/training';

import { resolveDeviceSource, type DeviceSource } from './deviceSource';
import { devicesMessages } from './messages';
import { TrainerSession, type ControlMode, type RideSample, type RoutePosition, type SessionSnapshot } from './trainerSession';
import { DEVICE_KINDS, isTrainer, type DeviceKind } from './types';

import type { LiveMetricsState } from './liveMetrics';
import type { RideRoute } from '../routeRide';

const TICK_MS = 1_000;
const CONTROL_MODES: ControlMode[] = ['erg', 'resistance', 'free', 'hr', 'route'];
/** Fallback timer; trainer notifications usually tick first (they are not throttled in a hidden tab, timers are). */
const FALLBACK_MS = 250;

export interface TrainerSessionApi {
  snapshot: SessionSnapshot;
  sourceKind: DeviceSource['kind'];
  bluetoothAvailable: boolean | null;
  connecting: Partial<Record<DeviceKind, boolean>>;
  connectError: string | null;
  connect(kind: DeviceKind): Promise<void>;
  disconnect(kind: DeviceKind): Promise<void>;
  setMode(mode: ControlMode): void;
  setResistance(percent: number): void;
  /** Route of the route mode; null (none picked, still loading) lets the trainer spin freely. */
  setRoute(route: RideRoute | null): void;
  /** Share of the real gradient the trainer reproduces (%). */
  setRouteDifficulty(percent: number): void;
  restartRoute(): void;
  /** Place on the route to persist with the ride trace. */
  routeState(): RoutePosition | null;
  /** Starts the trainer's spin-down; progress is in `snapshot.devices.trainer.spinDown`. */
  startSpinDown(): Promise<void>;
  /** Session totals (NP, TSS, kJ…) to persist with the ride trace. */
  metricsState(): LiveMetricsState;
}

function describeError(error: unknown): string | null {
  if (error instanceof DOMException && error.name === 'NotFoundError') return null; // chooser dismissed
  if (error instanceof Error) return error.message;
  return devicesMessages.t('connectFailed');
}

/**
 * Connects the workout execution to live devices: ticks metrics at 1 Hz (driven by trainer notifications, timer fallback),
 * applies ERG/resistance on every execution change and cleans up on exit.
 */
export function useTrainerSession(
  execution: WorkoutExecution | null,
  { search = typeof window === 'undefined' ? '' : window.location.search, onSample, onHeartbeat, hrTargetBpm, restoredMetrics, restoredRoute, restoredMode }: {
    search?: string;
    /** Session totals saved before a reload, read once. */
    restoredMetrics?: LiveMetricsState | null;
    /** Place on the route saved before a reload, read once. */
    restoredRoute?: RoutePosition | null;
    /** Control mode of this ride before a reload, read once. */
    restoredMode?: ControlMode | null;
    /** Pulse the heart-rate mode holds. */
    hrTargetBpm?: number;
    onSample?: (sample: RideSample) => void;
    /** Called right before each 1 Hz tick, e.g. to reconcile the workout clock when timers are throttled. */
    onHeartbeat?: () => void;
  } = {},
): TrainerSessionApi {
  const source = useMemo(() => resolveDeviceSource(search), [search]);
  const sampleRef = useRef(onSample);
  sampleRef.current = onSample;
  const heartbeatRef = useRef(onHeartbeat);
  heartbeatRef.current = onHeartbeat;
  const ftpWatts = execution?.ftpWatts ?? null;
  const restoredRef = useRef({ restoredMetrics, restoredRoute });
  const session = useMemo(
    () => new TrainerSession({ ftpWatts, onSample: (sample) => sampleRef.current?.(sample), ...restoredRef.current }),
    [ftpWatts],
  );
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const [connecting, setConnecting] = useState<Partial<Record<DeviceKind, boolean>>>({});
  const [connectError, setConnectError] = useState<string | null>(null);
  const [bluetoothAvailable, setBluetoothAvailable] = useState<boolean | null>(null);
  const executionRef = useRef(execution);
  executionRef.current = execution;

  useEffect(() => session.subscribe(rerender), [session]);
  // the rider's last control mode carries over to the next ride (e.g. heart-rate mode for easy weeks), except that
  // heart-rate and route modes never start a ride with power targets, which they ignore (a ramp test would be capped at 85 % FTP)
  const [storedMode, setStoredMode] = useLocalStorage<ControlMode>('workout-control-mode', 'erg');
  const [rideMode, setRideMode] = useState<ControlMode | null>(() => (restoredMode && CONTROL_MODES.includes(restoredMode) ? restoredMode : null));
  const remembered = CONTROL_MODES.includes(storedMode) ? storedMode : 'erg';
  const structured = (execution?.stepsSnapshot ?? []).some((step) =>
    step.powerPctFtpLow != null || step.powerPctFtpHigh != null || step.onPowerPctFtpLow != null || step.onPowerPctFtpHigh != null);
  const mode = rideMode ?? ((remembered === 'hr' || remembered === 'route') && structured ? 'erg' : remembered);
  useEffect(() => { session.setMode(mode); }, [session, mode]);
  const chooseMode = useCallback((next: ControlMode) => { setRideMode(next); setStoredMode(next); }, [setStoredMode]);
  useEffect(() => { if (hrTargetBpm != null) session.setHrTarget(hrTargetBpm); }, [session, hrTargetBpm]);

  useEffect(() => {
    let active = true;
    // Exposed for end-to-end tests and manual demo checks (e.g. simulating a dropped link).
    if (source.simulation) (window as Window & { __trainerSim?: unknown }).__trainerSim = source.simulation;
    void source.isAvailable().then((available) => { if (active) setBluetoothAvailable(available); });
    return () => {
      active = false;
      DEVICE_KINDS.forEach((kind) => {
        const device = session.device(kind);
        void device?.disconnect();
      });
      session.dispose();
      source.dispose();
    };
  }, [session, source]);

  const hasExecution = execution != null;
  useEffect(() => {
    if (!hasExecution) return;
    let active = true;
    DEVICE_KINDS.forEach((kind) => {
      // shown as connecting, so "Połącz" cannot start a second instance on the same GATT meanwhile
      setConnecting((current) => ({ ...current, [kind]: true }));
      void source.reconnectKnown(kind).then((device) => {
        if (!device) return;
        // player closed meanwhile, or the rider connected by hand first: do not leave a second instance holding the link
        if (active && !session.device(kind)) session.attach(device);
        else if (session.device(kind) !== device) void device.disconnect();
      }).finally(() => { if (active) setConnecting((current) => ({ ...current, [kind]: false })); });
    });
    return () => {
      active = false;
      // the workout went to another device or tab: free the trainer and the sensors for it
      DEVICE_KINDS.forEach((kind) => {
        const device = session.device(kind);
        session.detach(kind);
        void device?.disconnect();
      });
    };
  }, [hasExecution, session, source]);

  const running = execution?.status === 'RUNNING';
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const tickIfDue = () => {
      const now = Date.now();
      if (now - last < TICK_MS) return;
      // stay on the 1 s grid; after a long gap (no readings, throttled timer) restart it rather than burst
      last = now - last >= 2 * TICK_MS ? now : last + TICK_MS;
      heartbeatRef.current?.();
      const current = executionRef.current;
      if (current) session.tick(current.currentStepIndex, current.workoutElapsedMs, now);
    };
    const unsubscribe = session.subscribe(tickIfDue); // every reading emits; tick() emits too but is then not due
    const timer = window.setInterval(tickIfDue, FALLBACK_MS);
    return () => { unsubscribe(); window.clearInterval(timer); };
  }, [running, session]);

  useEffect(() => {
    if (!execution) return;
    void session.syncControl({
      running: execution.status === 'RUNNING',
      steps: execution.stepsSnapshot,
      stepIndex: execution.currentStepIndex,
      stepElapsedMs: execution.stepElapsedMs,
      adjustmentPct: execution.intensityAdjustmentPct,
      nowMs: Date.now(),
    });
  }, [execution, session]);

  const connect = useCallback(async (kind: DeviceKind) => {
    setConnectError(null);
    setConnecting((current) => ({ ...current, [kind]: true }));
    try {
      const device = kind === 'trainer' ? await source.connectTrainer()
        : kind === 'heartRate' ? await source.connectHeartRate() : await source.connectPowerMeter();
      const previous = session.device(kind);
      session.attach(device);
      // a replaced instance would keep its listeners and reconnect logic on the same device
      if (previous && previous !== device) void previous.disconnect();
    } catch (error) {
      setConnectError(describeError(error));
    } finally {
      setConnecting((current) => ({ ...current, [kind]: false }));
    }
  }, [session, source]);

  const startSpinDown = useCallback(async () => {
    const trainer = session.device('trainer');
    if (!isTrainer(trainer)) return;
    setConnectError(null);
    await trainer.startSpinDown().catch((error: unknown) => {
      // a refused start already shows as the failed spin-down state on the trainer card
      if (trainer.status().spinDown?.phase !== 'failed') setConnectError(describeError(error));
    });
  }, [session]);

  const disconnect = useCallback(async (kind: DeviceKind) => {
    const device = session.device(kind);
    session.detach(kind);
    await device?.disconnect();
  }, [session]);

  return {
    snapshot: session.snapshot(Date.now()),
    sourceKind: source.kind,
    bluetoothAvailable,
    connecting,
    connectError,
    connect,
    disconnect,
    setMode: chooseMode,
    setResistance: useCallback((percent: number) => session.setResistance(percent), [session]),
    setRoute: useCallback((route: RideRoute | null) => session.setRoute(route), [session]),
    setRouteDifficulty: useCallback((percent: number) => session.setRouteDifficulty(percent), [session]),
    restartRoute: useCallback(() => session.restartRoute(), [session]),
    routeState: useCallback(() => session.routeState(), [session]),
    startSpinDown,
    metricsState: useCallback(() => session.metricsState(), [session]),
  };
}
