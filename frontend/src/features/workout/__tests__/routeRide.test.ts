import { describe, expect, it } from 'vitest';

import { elevationAt, gradeAt, positionOnLine, shouldSendGrade, toRoutePoints, trainerGrade } from '../routeRide';

/** 1 km flat, 1 km at 6 %, 1 km down at 4 %, a point every 50 m. */
const hill = Array.from({ length: 61 }, (_, i) => {
  const distance = i * 50;
  return { distance, elevation: distance <= 1000 ? 200 : distance <= 2000 ? 200 + (distance - 1000) * 0.06 : 260 - (distance - 2000) * 0.04 };
});

describe('route ride', () => {
  it('reads elevation between the points and holds the ends', () => {
    expect(elevationAt(hill, 1525)).toBeCloseTo(231.5);
    expect(elevationAt(hill, -10)).toBe(200);
    expect(elevationAt(hill, 9999)).toBe(220);
  });

  it('gives the gradient under the wheels, eased in around a bend and flat after the finish', () => {
    expect(gradeAt(hill, 500)).toBeCloseTo(0);
    expect(gradeAt(hill, 1500)).toBeCloseTo(6);
    expect(gradeAt(hill, 1000)).toBeCloseTo(3);
    expect(gradeAt(hill, 2500)).toBeCloseTo(-4);
    expect(gradeAt(hill, 3000)).toBe(0);
    expect(gradeAt([], 0)).toBe(0);
  });

  it('smooths elevation noise that would read as a wall', () => {
    const noisy = hill.map((p, i) => ({ ...p, elevation: 200 + (i % 2 ? 1.5 : -1.5) })); // ±6 % between neighbours
    for (let m = 200; m < 2800; m += 10) expect(Math.abs(gradeAt(noisy, m))).toBeLessThan(1.5);
  });

  it('scales by difficulty and stays within the trainer range', () => {
    expect(trainerGrade(8, 50)).toBe(4);
    expect(trainerGrade(22, 100)).toBe(15);
    expect(trainerGrade(-18, 100)).toBe(-10);
  });

  it('sends the first gradient at once, then only noticeable changes every 2 s', () => {
    expect(shouldSendGrade(null, 0, 0)).toBe(true);
    expect(shouldSendGrade({ gradePct: 3, at: 0 }, 3.1, 10_000)).toBe(false);
    expect(shouldSendGrade({ gradePct: 3, at: 0 }, 4, 1_000)).toBe(false);
    expect(shouldSendGrade({ gradePct: 3, at: 0 }, 4, 2_000)).toBe(true);
  });

  it('builds the profile from ride streams without gaps and stops', () => {
    expect(toRoutePoints([10, 10, null, 30, 50], [200, 201, 202, null, 205])).toEqual([{ distance: 0, elevation: 200 }, { distance: 40, elevation: 205 }]);
  });

  it('places the rider on the line by the share of its length', () => {
    const line: [number, number][] = [[0, 0], [0, 1], [0, 1], [0, 3]];
    expect(positionOnLine(line, 0.5)).toEqual([0, 1.5]);
    expect(positionOnLine(line, 0)).toEqual([0, 0]);
    expect(positionOnLine(line, 2)?.[1]).toBeCloseTo(3);
    expect(positionOnLine([[0, 0]], 0.5)).toBeNull();
  });
});
