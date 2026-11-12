import { CircularProgress, Stack } from '@mui/material';

import SavedRoutesList from '@/components/route/SavedRoutesList';
import { routePlannerControlsMessages } from '@/components/route-planner/messages';
import RouteControls from '@/components/route-planner/RouteControls';
import RouteStats from '@/components/route-planner/RouteStats';
import SettingsSection from '@/components/settings/SettingsSection';
import type { useRoutePlannerState } from '@/pages/route-planner/useRoutePlannerState';

interface RoutePlannerSidebarProps {
  planner: ReturnType<typeof useRoutePlannerState>;
}

export default function RoutePlannerSidebar({ planner }: RoutePlannerSidebarProps) {
  const t = routePlannerControlsMessages.useT();
  return (
    <Stack spacing={3.5} sx={{ height: '100%', minHeight: 0 }}>
      {planner.waypoints.length >= 2 && (
        <RouteStats
          totalDistance={planner.totalDistance}
          totalGain={planner.totalGain}
          estimatedTimeSec={planner.estimatedTimeSec}
          estimatedTss={planner.estimatedTss}
          routePreview={planner.routePreview}
          routeProviderLabel={planner.routeProviderLabel}
          generationInfo={planner.generationInfo}
          showWeather={planner.showWeather}
          weatherStopCount={planner.routeWeatherStops.length}
          isRouting={planner.isRouting}
        />
      )}

      <RouteControls
        routeName={planner.routeName}
        routeDesc={planner.routeDesc}
        mapVariant={planner.mapVariant}
        showWeather={planner.showWeather}
        showCycleRoutes={planner.showCycleRoutes}
        routingPreferences={planner.routingPreferences}
        routePreview={planner.routePreview}
        generatorDistanceKm={planner.generatorDistanceKm}
        generatorStyle={planner.generatorStyle}
        generatorVariationLevel={planner.generatorVariationLevel}
        isGenerating={planner.isGenerating}
        isRouting={planner.isRouting}
        waypointCount={planner.waypoints.length}
        createRoutePending={planner.createRoutePending}
        generationInfo={planner.generationInfo}
        generationError={planner.generationError}
        defaultGeneratorDistanceKm={planner.defaultGeneratorDistanceKm}
        defaultGeneratorVariation={planner.defaultGeneratorVariation}
        onRouteNameChange={planner.setRouteName}
        onRouteDescChange={planner.setRouteDesc}
        onMapVariantChange={planner.setMapVariant}
        onShowWeatherChange={planner.setShowWeather}
        onShowCycleRoutesChange={planner.setShowCycleRoutes}
        onRoutingPreferencesChange={planner.setRoutingPreferences}
        onGeneratorDistanceKmChange={planner.setGeneratorDistanceKm}
        onGeneratorStyleChange={planner.setGeneratorStyle}
        onGeneratorVariationLevelChange={planner.setGeneratorVariationLevel}
        onGenerateFromHistory={planner.handleGenerateFromHistory}
        onUndo={planner.handleUndo}
        onClear={planner.handleClear}
        onSave={planner.handleSave}
      />

      <SettingsSection level="h2" title={t('page.savedRoutesTitle')}>
        {planner.routesLoading ? (
          <CircularProgress size={20} />
        ) : (
          <SavedRoutesList
            routes={planner.savedRoutes}
            selectedId={planner.selectedRouteId}
            onSelect={planner.handleSelectRoute}
            onDelete={planner.handleDeleteRoute}
            onExportGpx={planner.handleExportGpx}
          />
        )}
      </SettingsSection>
    </Stack>
  );
}
