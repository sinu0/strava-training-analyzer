import { Box } from '@mui/material';
import Grid from '@mui/material/Grid';

import { routePlannerControlsMessages } from '@/components/route-planner/messages';
import RouteElevationChart from '@/components/route-planner/RouteElevationChart';
import RouteMap from '@/components/route-planner/RouteMap';
import MobileShortcutPinButton from '@/components/settings/MobileShortcutPinButton';
import { useSaveUiPreferences, useUiPreferences } from '@/hooks/useUiPreferences';
import { useI18n } from '@/i18n';
import RoutePlannerSidebar from '@/pages/route-planner/RoutePlannerSidebar';
import { useRoutePlannerState } from '@/pages/route-planner/useRoutePlannerState';
import { Page, PageHeader, useTokens } from '@/ui';

export default function RoutePlannerPage() {
  const planner = useRoutePlannerState();
  const preferences = useUiPreferences();
  const savePreferences = useSaveUiPreferences();
  const { t } = useI18n();
  const tr = routePlannerControlsMessages.useT();
  const tokens = useTokens();

  return (
    <Page
      maxWidth={1440}
    >
      <PageHeader
        eyebrow={tr('page.eyebrow')}
        title={<Box component="span" sx={tokens.type.display}>{tr('page.title')}</Box>}
        description={tr('page.description')}
        actions={preferences.data ? (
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
      />
      <Grid container spacing={2} sx={{ flex: 1, minHeight: 0 }}>
        <Grid size={{ xs: 12, md: 8 }} sx={{ minHeight: 400 }}>
          <RouteMap
            waypoints={planner.waypoints}
            polyline={planner.polyline}
            mapVariant={planner.mapVariant}
            weatherStops={planner.routeWeatherStops}
            showWeather={planner.showWeather}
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
        </Grid>

        <Grid size={{ xs: 12, md: 4 }} sx={{ minHeight: 0 }}>
          <RoutePlannerSidebar planner={planner} />
        </Grid>
      </Grid>

      <RouteElevationChart
        elevationPoints={planner.elevationPoints}
        onHover={planner.setHighlightIdx}
      />
    </Page>
  );
}
