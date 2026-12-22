import { hasActiveWorkoutSnapshot } from '@/features/workout/offlineStore';

const KEY = 'stale-tab-reload';
const ONCE_PER_MS = 60_000;

/**
 * A tab opened before a release asks for screen files the server no longer has: load the new version.
 * Once a minute at most, so a file that is really missing cannot loop; never during a ride, a reload drops the trainer.
 */
export function reloadStaleTab(now = Date.now(), reload = () => window.location.reload()): boolean {
  if (!navigator.onLine || hasActiveWorkoutSnapshot()) return false;
  if (now - Number(sessionStorage.getItem(KEY) ?? 0) < ONCE_PER_MS) return false;
  sessionStorage.setItem(KEY, String(now));
  reload();
  return true;
}
