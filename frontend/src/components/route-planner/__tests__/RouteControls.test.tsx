import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_ROUTE_PREFERENCES } from '@/pages/route-planner/routePlannerReducer';

import RouteControls, { type RouteControlsProps } from '../RouteControls';

import type { RoutePlanningPreferences } from '../../../types/route';

function renderControls() {
  const props: RouteControlsProps = {
    routeName: '',
    routeDesc: '',
    mapVariant: 'standard',
    showWeather: false,
    showCycleRoutes: true,
    routingPreferences: DEFAULT_ROUTE_PREFERENCES,
    routePreview: null,
    generatorDistanceKm: 40,
    generatorStyle: 'balanced',
    generatorVariationLevel: 35,
    isGenerating: false,
    isRouting: false,
    waypointCount: 0,
    createRoutePending: false,
    generationInfo: null,
    generationError: null,
    defaultGeneratorDistanceKm: 40,
    defaultGeneratorVariation: 35,
    onRouteNameChange: vi.fn(),
    onRouteDescChange: vi.fn(),
    onMapVariantChange: vi.fn(),
    onShowWeatherChange: vi.fn(),
    onShowCycleRoutesChange: vi.fn(),
    onRoutingPreferencesChange: vi.fn(),
    onGeneratorDistanceKmChange: vi.fn(),
    onGeneratorStyleChange: vi.fn(),
    onGeneratorVariationLevelChange: vi.fn(),
    onGenerateFromHistory: vi.fn(),
    onUndo: vi.fn(),
    onClear: vi.fn(),
    onSave: vi.fn(),
  };
  render(<RouteControls {...props} />);
  return props;
}

function chooseOption(label: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(within(screen.getByRole('listbox')).getByText(option));
}

function appliedUpdate(onChange: RouteControlsProps['onRoutingPreferencesChange']): RoutePlanningPreferences {
  const updater = vi.mocked(onChange).mock.calls[0]![0];
  return updater(DEFAULT_ROUTE_PREFERENCES);
}

describe('RouteControls familiar-road and cycle-route preferences', () => {
  it('changes the familiar-roads preference', () => {
    const props = renderControls();
    expect(screen.getByRole('combobox', { name: 'Moje drogi' }).textContent).toBe('Preferuj');

    chooseOption('Moje drogi', 'Mocno');

    expect(appliedUpdate(props.onRoutingPreferencesChange)).toEqual({
      ...DEFAULT_ROUTE_PREFERENCES,
      familiarRoadsPreference: 'strong',
    });
  });

  it('changes the cycle-route preference', () => {
    const props = renderControls();

    chooseOption('Szlaki rowerowe', 'Wyłączone');

    expect(appliedUpdate(props.onRoutingPreferencesChange)).toEqual({
      ...DEFAULT_ROUTE_PREFERENCES,
      cycleRoutePreference: 'off',
    });
  });

  it('toggles the cycle-route overlay', () => {
    const props = renderControls();
    const toggle = screen.getByRole('switch', { name: 'Pokaż szlaki i ścieżki rowerowe' }) as HTMLInputElement;
    expect(toggle.checked).toBe(true);

    fireEvent.click(toggle);

    expect(props.onShowCycleRoutesChange).toHaveBeenCalledWith(false);
  });
});
