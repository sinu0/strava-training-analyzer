import { useMemo } from 'react';

import { useHistoryActivities } from '@/features/history/useHistory';
import RouteMap from '@/features/routes/map/RouteMap';
import { routePlannerControlsMessages } from '@/features/routes/messages';
import MobileShortcutPinButton from '@/features/routes/MobileShortcutPinButton';
import { useSaveUiPreferences, useUiPreferences } from '@/hooks/useUiPreferences';
import { useI18n } from '@/i18n';
import { ElevationProfile, Page } from '@/ui';
import { decodePolyline } from '@/utils/map';

import RoutePlannerView from './RoutePlannerView';
import { useRoutePlannerState } from './useRoutePlannerState';

/** Adapter of the route planner: `useRoutePlannerState` in, `RoutePlannerView` props out; the map and elevation profile as slots. */
export default function RoutePlannerPage() {
  const planner = useRoutePlannerState();
  const preferences = useUiPreferences();
  const savePreferences = useSaveUiPreferences();
  // the empty map opens where the last outdoor ride started
  const rides = useHistoryActivities({ sportType: 'rides', page: 0, size: 100 });
  const lastLine = rides.data?.items.find((ride) => !ride.indoor && ride.summaryPolyline)?.summaryPolyline;
  const home = useMemo(() => (lastLine ? decodePolyline(lastLine)[0] ?? null : null), [lastLine]);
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
            home={home}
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
