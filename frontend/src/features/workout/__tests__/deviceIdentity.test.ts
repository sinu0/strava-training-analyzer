import { describe, expect, it } from 'vitest';

import { workoutExecution } from '@/storybook/fixtures/workout';

import { describeDevice, deviceId, heldElsewhere } from '../deviceIdentity';

describe('device identity', () => {
  it.each([
    ['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', 'Pixel 9', 0, 'Android Pixel 9 · Chrome'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0', '', 0, 'Windows · Edge'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0', '', 0, 'Linux · Firefox'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15', '', 5, 'iPad · Safari'],
    ['curl/8', '', 0, ''],
  ])('names %s', (userAgent, model, touchPoints, name) => {
    expect(describeDevice(userAgent, model, touchPoints)).toBe(name);
  });

  it('counts only an unfinished workout of another device as held elsewhere', () => {
    expect(heldElsewhere(workoutExecution)).toBe(false);
    expect(heldElsewhere({ ...workoutExecution, deviceId: deviceId() })).toBe(false);
    expect(heldElsewhere({ ...workoutExecution, deviceId: 'phone' })).toBe(true);
    expect(heldElsewhere({ ...workoutExecution, deviceId: 'phone', status: 'COMPLETED' })).toBe(false);
  });
});
