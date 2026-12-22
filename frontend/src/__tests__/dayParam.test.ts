import { expect, it } from 'vitest';

import { dayParam } from '@/utils/localDate';

it('takes only real days from the address', () => {
  const params = new URLSearchParams('ok=2026-02-28&none=2026-02-30&text=abc&time=2026-02-28T10:00');
  expect(['ok', 'none', 'text', 'time', 'missing'].map((key) => dayParam(params, key))).toEqual(['2026-02-28', undefined, undefined, undefined, undefined]);
});
