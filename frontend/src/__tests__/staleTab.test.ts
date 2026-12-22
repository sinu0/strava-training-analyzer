import { beforeEach, describe, expect, it, vi } from 'vitest';

import { hasActiveWorkoutSnapshot } from '@/features/workout/offlineStore';
import { reloadStaleTab } from '@/pwa/staleTab';

vi.mock('@/features/workout/offlineStore', () => ({ hasActiveWorkoutSnapshot: vi.fn(() => false) }));

describe('reloadStaleTab', () => {
  beforeEach(() => sessionStorage.clear());

  it('reloads once, not in a loop, and again after a minute', () => {
    const reload = vi.fn();
    expect([reloadStaleTab(100_000, reload), reloadStaleTab(105_000, reload), reloadStaleTab(161_000, reload)]).toEqual([true, false, true]);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('never reloads during a ride', () => {
    vi.mocked(hasActiveWorkoutSnapshot).mockReturnValueOnce(true);
    const reload = vi.fn();
    expect(reloadStaleTab(100_000, reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
