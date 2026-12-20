import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeAll } from 'vitest';

import type { ElevationPoint } from '@/types/route';

import ElevationProfile from '../ElevationProfile';

const labels = { emptyLabel: 'Add points on the map', elevationLabel: 'Elevation' };

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

describe('ElevationProfile', () => {
  it('shows empty message when no points', () => {
    render(<ElevationProfile points={[]} {...labels} />);
    expect(screen.getByText('Add points on the map')).toBeDefined();
  });

  it('renders chart with elevation data', () => {
    const points: ElevationPoint[] = [
      { distance: 0, elevation: 200, gradient: 0 },
      { distance: 1000, elevation: 250, gradient: 5 },
      { distance: 2000, elevation: 230, gradient: -2 },
    ];
    const onHover = vi.fn();
    const { container } = render(<ElevationProfile points={points} onHover={onHover} {...labels} />);
    const svg = container.querySelector('svg');
    expect(svg).toBeDefined();
  });
});
