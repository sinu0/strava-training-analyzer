import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RouteGeneratorPanel, RoutePreferencesPanel, type RoutePreferencesPanelProps } from '@/features/routes/RoutePlannerControls';
import { DEFAULT_ROUTE_PREFERENCES } from '@/features/routes/routePlannerReducer';
import { plannerState } from '@/storybook/fixtures/route';
import type { RoutePlanningPreferences } from '@/types/route';

function renderPanel() {
  const props: RoutePreferencesPanelProps = {
    mapVariant: 'standard', showWeather: false, showCycleRoutes: true, routingPreferences: DEFAULT_ROUTE_PREFERENCES, routePreview: null,
    setMapVariant: vi.fn(), setShowWeather: vi.fn(), setShowCycleRoutes: vi.fn(), setRoutingPreferences: vi.fn(),
  };
  render(<RoutePreferencesPanel {...props} />);
  return props;
}

function chooseOption(label: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(within(screen.getByRole('listbox')).getByText(option));
}

function appliedUpdate(onChange: RoutePreferencesPanelProps['setRoutingPreferences']): RoutePlanningPreferences {
  const updater = vi.mocked(onChange).mock.calls[0]![0];
  return updater(DEFAULT_ROUTE_PREFERENCES);
}

describe('RoutePreferencesPanel familiar-road and cycle-route preferences', () => {
  it('changes the familiar-roads preference', () => {
    const props = renderPanel();
    expect(screen.getByRole('combobox', { name: 'Moje drogi' }).textContent).toBe('Preferuj');

    chooseOption('Moje drogi', 'Mocno');

    expect(appliedUpdate(props.setRoutingPreferences)).toEqual({ ...DEFAULT_ROUTE_PREFERENCES, familiarRoadsPreference: 'strong' });
  });

  it('changes the cycle-route preference', () => {
    const props = renderPanel();

    chooseOption('Szlaki rowerowe', 'Wyłączone');

    expect(appliedUpdate(props.setRoutingPreferences)).toEqual({ ...DEFAULT_ROUTE_PREFERENCES, cycleRoutePreference: 'off' });
  });

  it('toggles the cycle-route overlay', () => {
    const props = renderPanel();
    const toggle = screen.getByRole('switch', { name: 'Pokaż szlaki i ścieżki rowerowe' }) as HTMLInputElement;
    expect(toggle.checked).toBe(true);

    fireEvent.click(toggle);

    expect(props.setShowCycleRoutes).toHaveBeenCalledWith(false);
  });
});

describe('RouteGeneratorPanel target elevation', () => {
  it('passes a number when filled and null when cleared', () => {
    const setGeneratorElevationM = vi.fn();
    const { rerender } = render(<RouteGeneratorPanel {...plannerState({ setGeneratorElevationM })} />);
    const field = screen.getByRole('spinbutton', { name: 'Cel przewyższenia (m)' }) as HTMLInputElement;
    expect(field.value).toBe('');

    fireEvent.change(field, { target: { value: '850' } });
    expect(setGeneratorElevationM).toHaveBeenLastCalledWith(850);

    rerender(<RouteGeneratorPanel {...plannerState({ setGeneratorElevationM, generatorElevationM: 850 })} />);
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Cel przewyższenia (m)' }), { target: { value: '' } });
    expect(setGeneratorElevationM).toHaveBeenLastCalledWith(null);
  });
});
