import { routePlannerControlsMessages } from '@/components/route-planner/messages';
import RouteMap from '@/features/routes/map/RouteMap';
import MobileShortcutPinButton from '@/features/routes/MobileShortcutPinButton';
import { useSaveUiPreferences, useUiPreferences } from '@/hooks/useUiPreferences';
import { useI18n } from '@/i18n';
import { ElevationProfile, Page } from '@/ui';

import RoutePlannerView from './RoutePlannerView';
import { useRoutePlannerState } from './useRoutePlannerState';

/** Adapter of the route planner: `useRoutePlannerState` in, `RoutePlannerView` props out; the map and elevation profile as slots. */
export default function RoutePlannerPage() {
  const planner = useRoutePlannerState();
  const preferences = useUiPreferences();
  const savePreferences = useSaveUiPreferences();
  const { t } = useI18n();
  const tr = routePlannerControlsMessages.useT();

  return (
    <Page maxWidth={1480}>
      <RoutePlannerView
        planner={planner}
        pin={preferences.data ? (
          <MobileShortcutPinButton
            label={t('nav.routes.label')}
            path="/routes"
            preferences={preferences.data}
            saving={savePreferences.isPending}
            onSave={async (nextPreferences) => {
              await savePreferences.mutateAsync(nextPreferences);
            }}
          />
        ) : null}
        map={(
          <RouteMap
            waypoints={planner.waypoints}
            polyline={planner.polyline}
            mapVariant={planner.mapVariant}
            weatherStops={planner.routeWeatherStops}
            showWeather={planner.showWeather}
            showCycleRoutes={planner.showCycleRoutes}
            highlightIdx={planner.highlightIdx}
            generatedAlternatives={planner.generatedAlternatives}
            selectedAlternativeIndex={planner.selectedAlternativeIndex}
            createRoutePending={planner.createRoutePending}
            onAddWaypoint={planner.handleAddWaypoint}
            onMoveWaypoint={planner.handleMoveWaypoint}
            onRemoveWaypoint={planner.handleRemoveWaypoint}
            onCycleAlternative={planner.handleCycleAlternative}
            onSelectAlternative={planner.handleSelectAlternative}
            onSaveAlternative={planner.handleSaveAlternative}
          />
        )}
        elevation={<ElevationProfile points={planner.elevationPoints} emptyLabel={tr('elevationProfile.emptyHint')} elevationLabel={tr('elevationProfile.elevation')} onHover={planner.setHighlightIdx} />}
      />
    </Page>
  );
}
