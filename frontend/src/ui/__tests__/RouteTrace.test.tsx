import { ThemeProvider } from '@mui/material/styles';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createAppTheme } from '@/theme/theme';
import { routeGeometryFromPolyline, toRouteGeometry } from '@/utils/map';

import RouteTrace from '../RouteTrace';

describe('toRouteGeometry', () => {
  it('projects into the 0–100 box and needs two points', () => {
    expect(toRouteGeometry([[50, 19]])).toBeNull();
    const g = toRouteGeometry([[50, 19], [51, 20]])!;
    expect(g.start).toEqual([8, 92]);
    expect(g.end).toEqual([92, 8]);
    expect(routeGeometryFromPolyline('!!')).toBeNull();
  });
});

describe('RouteTrace', () => {
  it('draws the panel trace, or the empty caption without a route', () => {
    const { rerender, container } = render(<ThemeProvider theme={createAppTheme('dark')}><RouteTrace variant="panel" path="M 8 92 L 92 8" start={[8, 92]} end={[92, 8]} ariaLabel="Trace" emptyLabel="None" /></ThemeProvider>);
    expect(container.querySelectorAll('path').length).toBeGreaterThan(2);
    rerender(<ThemeProvider theme={createAppTheme('dark')}><RouteTrace variant="panel" path={null} ariaLabel="Trace" emptyLabel="None" /></ThemeProvider>);
    expect(screen.getByText('None')).toBeDefined();
  });
});
