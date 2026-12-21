import { describe, expect, it } from 'vitest';

import { pauseIndices } from '../streamSample';

describe('pauseIndices', () => {
  it('finds samples after a gap longer than the limit', () => {
    expect(pauseIndices([0, 1, 2, 1500, 1501])).toEqual([3]);
    expect(pauseIndices([0, 5, 10, 20])).toEqual([]);
  });
});
