export interface SparkPoint { x: number; y: number }

/** Maps values onto a `width × height` box (min at the bottom, `pad` px margin top and bottom). */
export function sparkPoints(values: number[], width: number, height: number, pad = 8): SparkPoint[] {
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  return values.map((value, position) => ({
    x: values.length > 1 ? (position / (values.length - 1)) * width : 0,
    y: pad + (1 - (value - min) / span) * (height - pad * 2),
  }));
}

/** Smooth cubic path through the points (horizontal tangents), starting with `M`. */
export function smoothPath(points: SparkPoint[]): string {
  return points.reduce((d, point, position) => {
    const previous = points[position - 1];
    if (!previous) return `M${point.x},${point.y}`;
    const mid = (previous.x + point.x) / 2;
    return `${d} C${mid},${previous.y} ${mid},${point.y} ${point.x},${point.y}`;
  }, '');
}
