import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import RoutePlannerView from '@/features/routes/RoutePlannerView';
import { plannerState, savedRoutes } from '@/storybook/fixtures/route';

const renderView = (overrides: Parameters<typeof plannerState>[0] = {}) =>
  render(<MemoryRouter><RoutePlannerView planner={plannerState(overrides)} map={<div data-testid="map" />} elevation={<div data-testid="elevation" />} /></MemoryRouter>);

describe('RoutePlannerView', () => {
  it('shows the route key numbers only with two waypoints', () => {
    renderView();
    expect(screen.getByRole('heading', { level: 1, name: 'Trasy' })).toBeDefined();
    expect(screen.getByLabelText('Statystyki')).toBeDefined();
    expect(screen.getByText('12.4 km')).toBeDefined();
    expect(screen.getByTestId('map')).toBeDefined();
    expect(screen.getByTestId('elevation')).toBeDefined();
  });

  it('hides the summary before a route is drawn', () => {
    renderView({ waypoints: [] });
    expect(screen.queryByLabelText('Statystyki')).toBeNull();
  });

  it('selects, exports and deletes saved routes and marks the selected one', () => {
    const handleSelectRoute = vi.fn();
    const handleExportGpx = vi.fn();
    const handleDeleteRoute = vi.fn();
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView; // missing in jsdom
    renderView({ handleSelectRoute, handleExportGpx, handleDeleteRoute, selectedRouteId: 'route-1' });
    const pick = screen.getByRole('button', { name: /^Ojców valley/ });
    expect(screen.getByRole('button', { name: /^Tyniec loop/ }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(pick);
    expect(handleSelectRoute).toHaveBeenCalledWith(savedRoutes[1]);
    expect(scrollIntoView).toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: 'Pobierz GPX' })[0]!);
    expect(handleExportGpx).toHaveBeenCalledWith('route-1');
    fireEvent.click(screen.getAllByRole('button', { name: 'Usuń' })[1]!);
    expect(handleDeleteRoute).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Usunąć „Ojców valley”?' })).getByRole('button', { name: 'Usuń' }));
    expect(handleDeleteRoute).toHaveBeenCalledWith('route-2');
  });

  it('shows the empty saved-routes state and disables save without a name', () => {
    renderView({ savedRoutes: [], routeName: ' ' });
    expect(screen.getByText('Brak zapisanych tras')).toBeDefined();
    expect((screen.getByRole('button', { name: 'Zapisz' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
