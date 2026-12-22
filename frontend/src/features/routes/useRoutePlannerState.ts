import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useReducer } from 'react';

import { routePlannerControlsMessages } from '@/features/routes/messages';
import {
  routePreviewKey,
  useCreateRoute,
  useDeleteRoute,
  useExportGpx,
  useGenerateRouteAlternatives,
  useRouteElevation,
  useRoutePreview,
  useRouteWeather,
  useRoutes,
} from '@/hooks/useRoutePlanner';
import type { WeatherData } from '@/types/analytics';
import type {
  GeneratedRouteSuggestion,
  PlannedRoute,
  RoutePreview,
  RouteWaypoint,
} from '@/types/route';
import { getApiErrorMessage } from '@/utils/errorHandling';
import { buildRouteWeatherStops } from '@/utils/routePlannerMap';

import {
  createRoutePlannerInitialState,
  DEFAULT_GENERATOR_DISTANCE_KM,
  DEFAULT_GENERATOR_VARIATION,
  routePlannerReducer,
  type RoutePoint,
} from './routePlannerReducer';

/** Add/drag wait this long after the last change before the route is recalculated. */
const ROUTE_DEBOUNCE_MS = 220;

type RouteWeatherStopWithStatus = ReturnType<typeof buildRouteWeatherStops>[number] & {
  weather: WeatherData | null;
  isLoading: boolean;
};

function buildSavedRoutePreview(route: PlannedRoute): RoutePreview {
  return {
    polyline: route.polyline || [],
    distanceM: route.totalDistanceM,
    elevationGainM: route.totalElevationGainM,
    estimatedTimeSec: route.estimatedTimeSec,
    estimatedTss: route.estimatedTss,
    provider: 'saved',
    profile: '',
    pavedDistanceM: null,
    unpavedDistanceM: null,
    cyclewayDistanceM: null,
    quietDistanceM: null,
    notices: [],
  };
}

function getDefaultShowWeather(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  return new URLSearchParams(window.location.search).get('showWeather') === '1';
}

function getRouteProviderLabel(routePreview: RoutePreview | null): string | null {
  if (routePreview?.provider === 'saved') {
    return routePlannerControlsMessages.t('routingProfile.savedRoute');
  }

  if (routePreview?.provider) {
    return routePreview.provider.toUpperCase();
  }

  return null;
}

export function useRoutePlannerState() {
  const [state, dispatch] = useReducer(
    routePlannerReducer,
    getDefaultShowWeather(),
    createRoutePlannerInitialState,
  );
  const {
    waypoints,
    routedWaypoints,
    routeName,
    routeDesc,
    highlightIdx,
    selectedRouteId,
    mapVariant,
    showWeather,
    showCycleRoutes,
    routingPreferences,
    generatorDistanceKm,
    generatorStyle,
    generatorVariationLevel,
    generatorElevationM,
    generationInfo,
    selectedAlternativeIndex,
  } = state;

  const queryClient = useQueryClient();
  const { data: savedRoutes = [], isLoading: routesLoading } = useRoutes();
  const createRoute = useCreateRoute();
  const deleteRoute = useDeleteRoute();
  const exportGpx = useExportGpx();
  const generate = useGenerateRouteAlternatives();

  useEffect(() => {
    if (waypoints === routedWaypoints) {
      return undefined;
    }
    const timeout = setTimeout(() => dispatch({ type: 'commit-waypoints' }), ROUTE_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [routedWaypoints, waypoints]);

  const route = useRoutePreview(routedWaypoints, routingPreferences);
  const routePreview = routedWaypoints.length < 2 ? null : route.data ?? null;
  const polyline = useMemo(() => route.data?.polyline ?? [], [route.data]);
  const elevation = useRouteElevation(polyline);
  const totalGain = routePreview && routePreview.elevationGainM > 0 ? routePreview.elevationGainM : elevation.gain;

  const generatedAlternatives = useMemo(() => generate.data ?? [], [generate.data]);
  const generationError = generate.isError
    ? getApiErrorMessage(generate.error, routePlannerControlsMessages.t('state.generationFailed'))
    : generate.data?.length === 0 ? routePlannerControlsMessages.t('state.noSuggestions') : null;

  const weatherStops = useMemo(
    () => buildRouteWeatherStops(waypoints, polyline),
    [polyline, waypoints],
  );
  const weatherQueries = useRouteWeather(
    weatherStops,
    showWeather && weatherStops.length > 0,
  );
  const routeWeatherStops = useMemo<RouteWeatherStopWithStatus[]>(
    () =>
      weatherStops.map((stop, index) => ({
        ...stop,
        weather: weatherQueries[index]?.data ?? null,
        isLoading: weatherQueries[index]?.isLoading ?? false,
      })),
    [weatherQueries, weatherStops],
  );

  const setRouteName = useCallback((value: string) => {
    dispatch({ type: 'set-route-name', routeName: value });
  }, []);

  const setRouteDesc = useCallback((value: string) => {
    dispatch({ type: 'set-route-desc', routeDesc: value });
  }, []);

  const setMapVariant = useCallback((value: typeof mapVariant) => {
    dispatch({ type: 'set-map-variant', mapVariant: value });
  }, []);

  const setShowWeather = useCallback((value: boolean) => {
    dispatch({ type: 'set-show-weather', showWeather: value });
  }, []);

  const setShowCycleRoutes = useCallback((value: boolean) => {
    dispatch({ type: 'set-show-cycle-routes', showCycleRoutes: value });
  }, []);

  const setRoutingPreferences = useCallback(
    (updater: (current: typeof routingPreferences) => typeof routingPreferences) => {
      dispatch({ type: 'set-routing-preferences', routingPreferences: updater(routingPreferences) });
    },
    [routingPreferences],
  );

  const setGeneratorDistanceKm = useCallback((value: number) => {
    dispatch({ type: 'set-generator-distance-km', generatorDistanceKm: value });
  }, []);

  const setGeneratorStyle = useCallback((value: typeof generatorStyle) => {
    dispatch({ type: 'set-generator-style', generatorStyle: value });
  }, []);

  const setGeneratorVariationLevel = useCallback((value: number) => {
    dispatch({ type: 'set-generator-variation-level', generatorVariationLevel: value });
  }, []);

  const setGeneratorElevationM = useCallback((value: number | null) => {
    dispatch({
      type: 'set-generator-elevation-m',
      // backend accepts 0–5000 m
      generatorElevationM: value == null || !Number.isFinite(value) ? null : Math.min(5000, Math.max(0, Math.round(value))),
    });
  }, []);

  const setHighlightIdx = useCallback((value: number | null) => {
    dispatch({ type: 'set-highlight-index', highlightIdx: value });
  }, []);

  // Resetting the mutation also drops a generation still in flight, so it cannot overwrite the edit.
  const { reset: resetGenerated } = generate;
  const editWaypoints = useCallback(
    (nextWaypoints: RoutePoint[], commit: boolean) => {
      dispatch({ type: 'set-waypoints', waypoints: nextWaypoints, commit });
      resetGenerated();
    },
    [resetGenerated],
  );

  const handleAddWaypoint = useCallback(
    (latlng: RoutePoint, afterIndex?: number) => {
      const insertAt =
        afterIndex == null ? waypoints.length : Math.min(waypoints.length, afterIndex + 1);
      editWaypoints([...waypoints.slice(0, insertAt), latlng, ...waypoints.slice(insertAt)], false);
    },
    [editWaypoints, waypoints],
  );

  const handleRemoveWaypoint = useCallback(
    (index: number) => {
      editWaypoints(waypoints.filter((_, waypointIndex) => waypointIndex !== index), true);
    },
    [editWaypoints, waypoints],
  );

  const handleMoveWaypoint = useCallback(
    (index: number, latlng: RoutePoint) => {
      editWaypoints(
        waypoints.map((waypoint, waypointIndex) => (waypointIndex === index ? latlng : waypoint)),
        false,
      );
    },
    [editWaypoints, waypoints],
  );

  const handleUndo = useCallback(() => {
    if (waypoints.length > 0) {
      editWaypoints(waypoints.slice(0, -1), true);
    }
  }, [editWaypoints, waypoints]);

  const handleClear = useCallback(() => {
    dispatch({ type: 'clear-route' });
    resetGenerated();
  }, [resetGenerated]);

  const handleSave = useCallback(() => {
    if (!routeName.trim() || waypoints.length < 2) {
      return;
    }

    const waypointModels: RouteWaypoint[] = waypoints.map((waypoint, index) => ({
      index,
      lat: waypoint[0],
      lng: waypoint[1],
    }));

    createRoute.mutate({
      name: routeName,
      description: routeDesc || undefined,
      waypoints: waypointModels,
      polyline,
      elevations: elevation.elevations,
    });
  }, [createRoute, elevation.elevations, polyline, routeDesc, routeName, waypoints]);

  /** Shows a route that is already known (saved or generated) by seeding the preview cache for its waypoints. */
  const showKnownRoute = useCallback(
    (knownWaypoints: RoutePoint[], preview: RoutePreview) => {
      queryClient.setQueryData(routePreviewKey(knownWaypoints, routingPreferences), preview);
    },
    [queryClient, routingPreferences],
  );

  const handleSelectRoute = useCallback(
    (selected: PlannedRoute) => {
      const nextWaypoints: RoutePoint[] = selected.waypoints.map((waypoint) => [waypoint.lat, waypoint.lng]);
      showKnownRoute(nextWaypoints, buildSavedRoutePreview(selected));
      dispatch({ type: 'load-saved-route', route: selected, waypoints: nextWaypoints });
      resetGenerated();
    },
    [resetGenerated, showKnownRoute],
  );

  const handleDeleteRoute = useCallback(
    (id: string) => {
      deleteRoute.mutate(id);

      if (selectedRouteId === id) {
        handleClear();
      }
    },
    [deleteRoute, handleClear, selectedRouteId],
  );

  const handleExportGpx = useCallback(
    (id: string) => {
      exportGpx.mutate(id, {
        onSuccess: (blob) => {
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = `${savedRoutes.find((saved) => saved.id === id)?.name ?? 'route'}.gpx`;
          anchor.click();
          URL.revokeObjectURL(url);
        },
      });
    },
    [exportGpx, savedRoutes],
  );

  const applyAlternative = useCallback(
    (suggestion: GeneratedRouteSuggestion, alternativeIndex: number) => {
      const preview = suggestion.preview;
      const hasRoutedPolyline = preview.polyline.length > 1 && preview.provider !== 'MANUAL';
      showKnownRoute(suggestion.waypoints ?? [], {
        ...preview,
        polyline: hasRoutedPolyline ? preview.polyline : suggestion.waypoints ?? [],
      });
      dispatch({ type: 'apply-generated-alternative', suggestion, alternativeIndex });
    },
    [showKnownRoute],
  );

  const handleGenerateFromHistory = useCallback(() => {
    generate.mutate(
      {
        startPoint: waypoints[0] ?? null,
        targetDistanceKm: generatorDistanceKm,
        style: generatorStyle,
        variationLevel: generatorVariationLevel,
        ...(generatorElevationM != null ? { targetElevationM: generatorElevationM } : {}),
        seed: Date.now(),
        routePlanningPreferences: routingPreferences,
      },
      {
        // per-call callback: fires only for the latest generation that was not reset by an edit
        onSuccess: (suggestions) => {
          if (suggestions[0]) {
            applyAlternative(suggestions[0], 0);
          }
        },
      },
    );
  }, [
    applyAlternative,
    generate,
    generatorDistanceKm,
    generatorElevationM,
    generatorStyle,
    generatorVariationLevel,
    routingPreferences,
    waypoints,
  ]);

  const handleCycleAlternative = useCallback(
    (direction: -1 | 1) => {
      if (generatedAlternatives.length === 0) {
        return;
      }

      const nextIndex =
        (selectedAlternativeIndex + direction + generatedAlternatives.length) %
        generatedAlternatives.length;

      applyAlternative(generatedAlternatives[nextIndex]!, nextIndex);
    },
    [applyAlternative, generatedAlternatives, selectedAlternativeIndex],
  );

  const handleSelectAlternative = useCallback(
    (index: number) => {
      const suggestion = generatedAlternatives[index];
      if (suggestion) {
        applyAlternative(suggestion, index);
      }
    },
    [applyAlternative, generatedAlternatives],
  );

  const handleSaveAlternative = useCallback(
    (suggestion: GeneratedRouteSuggestion) => {
      const waypointModels: RouteWaypoint[] = (suggestion.waypoints ?? []).map(
        (waypoint, index) => ({
          index,
          lat: waypoint[0],
          lng: waypoint[1],
        }),
      );

      createRoute.mutate({
        name: `Sugestia: ${suggestion.sourceName ?? 'generowana'}`,
        description: suggestion.strategy,
        waypoints: waypointModels,
        polyline: suggestion.preview?.polyline ?? suggestion.waypoints ?? [],
        elevations: [],
      });
    },
    [createRoute],
  );

  return {
    waypoints,
    polyline,
    elevationPoints: elevation.points,
    routeName,
    routeDesc,
    isRouting: route.isFetching,
    highlightIdx,
    selectedRouteId,
    totalDistance: route.data?.distanceM ?? 0,
    totalGain,
    estimatedTimeSec: route.data?.estimatedTimeSec ?? 0,
    estimatedTss: route.data?.estimatedTss ?? 0,
    mapVariant,
    showWeather,
    showCycleRoutes,
    routingPreferences,
    routePreview,
    generatorDistanceKm,
    generatorStyle,
    generatorVariationLevel,
    generatorElevationM,
    isGenerating: generate.isPending,
    generationInfo,
    generatedAlternatives,
    selectedAlternativeIndex,
    generationError,
    savedRoutes,
    routesLoading,
    routeWeatherStops,
    routeProviderLabel: getRouteProviderLabel(routePreview),
    createRoutePending: createRoute.isPending,
    defaultGeneratorDistanceKm: DEFAULT_GENERATOR_DISTANCE_KM,
    defaultGeneratorVariation: DEFAULT_GENERATOR_VARIATION,
    setRouteName,
    setRouteDesc,
    setMapVariant,
    setShowWeather,
    setShowCycleRoutes,
    setRoutingPreferences,
    setGeneratorDistanceKm,
    setGeneratorStyle,
    setGeneratorVariationLevel,
    setGeneratorElevationM,
    setHighlightIdx,
    handleAddWaypoint,
    handleRemoveWaypoint,
    handleMoveWaypoint,
    handleUndo,
    handleClear,
    handleSave,
    handleSelectRoute,
    handleDeleteRoute,
    handleExportGpx,
    handleGenerateFromHistory,
    handleCycleAlternative,
    handleSelectAlternative,
    handleSaveAlternative,
  };
}

export type RoutePlanner = ReturnType<typeof useRoutePlannerState>;
