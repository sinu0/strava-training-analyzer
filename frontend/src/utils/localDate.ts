/** Calendar dates are not instants: do not serialize local midnight as UTC. */
export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** "2026-03-29" → that local day at noon: midnight can fall off the day across DST changes, and no "Z" keeps it local. */
export function parseLocalDate(isoDay: string): Date {
  return new Date(`${isoDay}T12:00:00`);
}
