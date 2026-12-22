import type { ActualPowerPoint } from '@/features/workout/chart/WorkoutPowerChart';

import type { LiveMetricsState } from './devices/liveMetrics';
import type { ControlMode, RoutePosition } from './devices/trainerSession';
import type { HrModeSample } from './hrModeSummary';

/** What the player keeps of a ride only in memory: the power trace (profile, ramp test), heart-rate-mode seconds and session totals. */
export interface RideTrace {
  power: ActualPowerPoint[];
  hr: HrModeSample[];
  metrics: LiveMetricsState | null;
  /** Place on the route of the route mode. */
  route: RoutePosition | null;
  /** Seconds ridden in route mode. */
  routeSeconds: number;
  /** Control mode in use, so a reload does not bring ERG back. */
  mode: ControlMode | null;
}

const PREFIX = 'workout-trace:';
const key = (executionId: string) => `${PREFIX}${executionId}`;
const EMPTY: RideTrace = { power: [], hr: [], metrics: null, route: null, routeSeconds: 0, mode: null };

/**
 * Restores the trace after a reload or a tab Android killed in the background (riding with the YouTube app on top),
 * so the ramp test result and the heart-rate summary survive it.
 */
export function loadTrace(executionId: string): RideTrace {
  try {
    const stored = JSON.parse(localStorage.getItem(key(executionId)) ?? 'null') as Partial<RideTrace> | null;
    return {
      power: Array.isArray(stored?.power) ? stored.power : [],
      hr: Array.isArray(stored?.hr) ? stored.hr : [],
      metrics: typeof stored?.metrics?.session?.durationSec === 'number' ? stored.metrics : null,
      route: typeof stored?.route?.meters === 'number' ? stored.route : null,
      routeSeconds: typeof stored?.routeSeconds === 'number' ? stored.routeSeconds : 0,
      mode: stored?.mode ?? null,
    };
  } catch {
    return EMPTY;
  }
}

export function saveTrace(executionId: string, trace: RideTrace) {
  try {
    // one ride runs at a time: traces of rides left without saving the summary would pile up over a winter
    Object.keys(localStorage).filter((k) => k.startsWith(PREFIX) && k !== key(executionId)).forEach((k) => localStorage.removeItem(k));
    localStorage.setItem(key(executionId), JSON.stringify(trace));
  } catch {
    // storage full or blocked: the trace stays in memory, as before
  }
}

export function clearTrace(executionId: string) {
  localStorage.removeItem(key(executionId));
}
