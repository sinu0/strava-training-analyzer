import { beforeEach, describe, expect, it } from 'vitest';

import { clearTrace, loadTrace, saveTrace } from '../traceStore';

describe('traceStore', () => {
  beforeEach(() => localStorage.clear());

  it('restores what was saved for the execution and forgets it when cleared', () => {
    const trace = { power: [{ sec: 1, pct: 50 }], hr: [{ bpm: 120, watts: 140, targetBpm: 130 }], metrics: null, route: null, routeSeconds: 0, mode: null };
    saveTrace('e1', trace);
    expect(loadTrace('e1')).toEqual(trace);
    expect(loadTrace('e2')).toEqual({ power: [], hr: [], metrics: null, route: null, routeSeconds: 0, mode: null });
    clearTrace('e1');
    expect(loadTrace('e1')).toEqual({ power: [], hr: [], metrics: null, route: null, routeSeconds: 0, mode: null });
  });

  it('drops traces of older rides when a new one is saved', () => {
    saveTrace('old', { power: [{ sec: 1, pct: 40 }], hr: [], metrics: null, route: null, routeSeconds: 0, mode: null });
    saveTrace('new', { power: [{ sec: 1, pct: 60 }], hr: [], metrics: null, route: null, routeSeconds: 0, mode: null });
    expect(localStorage.getItem('workout-trace:old')).toBeNull();
    expect(loadTrace('new').power).toHaveLength(1);
  });

  it('treats a garbled entry as no trace', () => {
    localStorage.setItem('workout-trace:e1', '{nope');
    expect(loadTrace('e1')).toEqual({ power: [], hr: [], metrics: null, route: null, routeSeconds: 0, mode: null });
    localStorage.setItem('workout-trace:e1', JSON.stringify({ power: 'x' }));
    expect(loadTrace('e1')).toEqual({ power: [], hr: [], metrics: null, route: null, routeSeconds: 0, mode: null });
  });
});
