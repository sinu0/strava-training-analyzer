/** Calendar dates are not instants: do not serialize local midnight as UTC. */
export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** "2026-03-29" → that local day at noon: midnight can fall off the day across DST changes, and no "Z" keeps it local. */
export function parseLocalDate(isoDay: string): Date {
  return new Date(`${isoDay}T12:00:00`);
}

/** A `YYYY-MM-DD` from the address bar, or undefined when it is missing or not a real day. */
export function dayParam(params: URLSearchParams, key: string): string | undefined {
  const value = params.get(key) ?? '';
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && localDate(parseLocalDate(value)) === value ? value : undefined;
}
