/** Riding a real route on the trainer: gradient under the wheels, what the trainer is asked for and the place on the map. */

export interface RoutePoint {
  /** Metres from the start, strictly increasing. */
  distance: number;
  /** Metres above sea level. */
  elevation: number;
}

export interface RideRoute {
  /** `ride:<activity id>` or `saved:<route id>`. */
  id: string;
  points: RoutePoint[];
  /** The line for the map; may be simplified, so positions go by the share of its length. */
  line: [number, number][];
}

/** Elevations further than this ahead and behind do not count: GPS and terrain-model noise is averaged out, short ramps stay. */
const SMOOTHING_M = 100;
const SMOOTHING_STEP_M = 20;
/** The Suito reproduces up to 15 %; without a motor a descent can only take the load off. */
const TRAINER_GRADE = { min: -10, max: 15 } as const;
/** A smaller change is not felt, and every command costs a Bluetooth write. */
const MIN_GRADE_CHANGE = 0.2;
const MIN_COMMAND_GAP_MS = 2_000;

export const routeLength = (points: RoutePoint[]) => points[points.length - 1]?.distance ?? 0;

/** Pairs the streams of a ride, leaving out gaps and samples without movement (they would divide by zero). */
export function toRoutePoints(distance: Array<number | null>, elevation: Array<number | null>): RoutePoint[] {
  const points: RoutePoint[] = [];
  distance.forEach((d, i) => {
    const e = elevation[i];
    if (d == null || e == null || (points.length > 0 && d <= routeLength(points))) return;
    points.push({ distance: d, elevation: e });
  });
  const start = points[0]?.distance ?? 0;
  return points.map((p) => ({ ...p, distance: p.distance - start }));
}

export function elevationAt(points: RoutePoint[], meters: number): number {
  let low = 0;
  let high = points.length - 1;
  if (meters <= points[low]!.distance) return points[low]!.elevation;
  if (meters >= points[high]!.distance) return points[high]!.elevation;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (points[middle]!.distance <= meters) low = middle; else high = middle;
  }
  const from = points[low]!;
  const to = points[high]!;
  return from.elevation + ((to.elevation - from.elevation) * (meters - from.distance)) / (to.distance - from.distance);
}

/** Smoothed gradient (%) at a distance: mean elevation of the stretch ahead against the stretch behind; flat past the end. */
export function gradeAt(points: RoutePoint[], meters: number): number {
  if (points.length < 2 || meters >= routeLength(points)) return 0;
  let rise = 0;
  let run = 0;
  for (let offset = SMOOTHING_STEP_M; offset <= SMOOTHING_M; offset += SMOOTHING_STEP_M) {
    rise += elevationAt(points, meters + offset) - elevationAt(points, meters - offset);
    run += 2 * offset;
  }
  return (rise / run) * 100;
}

/** Gradient sent to the trainer: scaled by the difficulty (%) and kept within what it can do. */
export const trainerGrade = (gradePct: number, difficultyPct: number) =>
  Math.round(Math.max(TRAINER_GRADE.min, Math.min(TRAINER_GRADE.max, (gradePct * difficultyPct) / 100)) * 10) / 10;

export function shouldSendGrade(last: { gradePct: number; at: number } | null, gradePct: number, nowMs: number): boolean {
  if (!last) return true;
  return Math.abs(gradePct - last.gradePct) >= MIN_GRADE_CHANGE && nowMs - last.at >= MIN_COMMAND_GAP_MS;
}

/** Point at a share (0–1) of the line's length; null for a line without two points. */
export function positionOnLine(line: [number, number][], share: number): [number, number] | null {
  if (line.length < 2) return null;
  // flat-earth lengths are enough to place a marker
  const lonScale = Math.cos((line[0]![0] * Math.PI) / 180);
  const lengths = line.slice(1).map(([lat, lon], i) => Math.hypot(lat - line[i]![0], (lon - line[i]![1]) * lonScale));
  let left = Math.max(0, Math.min(1, share)) * lengths.reduce((sum, length) => sum + length, 0);
  for (let i = 0; i < lengths.length; i += 1) {
    const length = lengths[i]!;
    if (left <= length && length > 0) {
      const [from, to] = [line[i]!, line[i + 1]!];
      return [from[0] + ((to[0] - from[0]) * left) / length, from[1] + ((to[1] - from[1]) * left) / length];
    }
    left -= length;
  }
  return line[line.length - 1]!;
}
