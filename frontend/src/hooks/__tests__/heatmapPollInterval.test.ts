import { describe, expect, it } from 'vitest';

import { POLL_FAST } from '@/constants/queryConfig';

import { heatmapPollInterval } from '../useActivities';

describe('heatmapPollInterval', () => {
  it('polls while rides are pending or the heatmap is rebuilding', () => {
    expect(heatmapPollInterval({ status: 'ready', pendingCount: 3 })).toBe(POLL_FAST);
    expect(heatmapPollInterval({ status: 'rebuilding', pendingCount: 0 })).toBe(POLL_FAST);
  });

  it('stops when the aggregate is ready and nothing is pending', () => {
    expect(heatmapPollInterval({ status: 'ready', pendingCount: 0 })).toBe(false);
    expect(heatmapPollInterval(undefined)).toBe(false);
  });
});
