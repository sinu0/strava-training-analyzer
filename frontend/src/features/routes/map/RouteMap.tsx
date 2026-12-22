import ArrowBackIosNewRoundedIcon from '@mui/icons-material/ArrowBackIosNewRounded';
import ArrowForwardIosRoundedIcon from '@mui/icons-material/ArrowForwardIosRounded';
import SaveIcon from '@mui/icons-material/Save';
import { Box, Stack, Typography, Chip, IconButton, Button } from '@mui/material';


import type { MapTileVariant } from '@/constants/mapTiles';
import { formatRoutingProfile, routePlannerControlsMessages } from '@/features/routes/messages';
import type { GeneratedRouteSuggestion, GeneratedRouteStyle } from '@/types/route';
import { MapOverlay, PageDots } from '@/ui';
import { formatNumber } from '@/utils/formatters';

import RouteDrawingMap, { type RouteWeatherMarker } from './RouteDrawingMap';

type Translator = ReturnType<typeof routePlannerControlsMessages.useT>;

function formatGeneratedStyle(style: GeneratedRouteStyle, t: Translator): string {
  switch (style) {
    case 'easier':
      return t('generatedStyle.easier');
    case 'harder':
      return t('generatedStyle.harder');
    case 'longer':
      return t('generatedStyle.longer');
    case 'balanced':
    default:
      return t('generatedStyle.balanced');
  }
}

export interface RouteMapProps {
  waypoints: [number, number][];
  polyline: [number, number][];
  mapVariant: MapTileVariant;
  weatherStops: RouteWeatherMarker[];
  showWeather: boolean;
  showCycleRoutes: boolean;
  highlightIdx: number | null;
  /** Where the map opens before anything is drawn. */
  home?: [number, number] | null;
  generatedAlternatives: GeneratedRouteSuggestion[];
  selectedAlternativeIndex: number;
  createRoutePending: boolean;
  onAddWaypoint: (latlng: [number, number], afterIndex?: number) => void;
  onMoveWaypoint: (index: number, latlng: [number, number]) => void;
  onRemoveWaypoint: (index: number) => void;
  onCycleAlternative: (direction: -1 | 1) => void;
  onSelectAlternative: (index: number) => void;
  onSaveAlternative: (suggestion: GeneratedRouteSuggestion) => void;
}

export default function RouteMap({
  waypoints,
  polyline,
  mapVariant,
  weatherStops,
  showWeather,
  showCycleRoutes,
  highlightIdx,
  home,
  generatedAlternatives,
  selectedAlternativeIndex,
  createRoutePending,
  onAddWaypoint,
  onMoveWaypoint,
  onRemoveWaypoint,
  onCycleAlternative,
  onSelectAlternative,
  onSaveAlternative,
}: RouteMapProps) {
  const t = routePlannerControlsMessages.useT();
  return (
    <Box sx={{ height: '100%', position: 'relative' }}>
      <RouteDrawingMap
        waypoints={waypoints}
        polyline={polyline}
        mapVariant={mapVariant}
        weatherStops={weatherStops}
        showWeather={showWeather}
        showCycleRoutes={showCycleRoutes}
        onAddWaypoint={onAddWaypoint}
        onMoveWaypoint={onMoveWaypoint}
        onRemoveWaypoint={onRemoveWaypoint}
        highlightIndex={highlightIdx}
        home={home}
      />
      {generatedAlternatives.length > 0 ? (
        <MapOverlay
          sx={{
            position: 'absolute',
            left: { xs: 10, md: 20 },
            right: { xs: 10, md: 'auto' },
            bottom: 16,
            zIndex: 1200,
            width: { xs: 'auto', md: 360 },
            maxWidth: 'calc(100% - 20px)',
          }}
        >
          <Stack spacing={1}>
            <Stack
              direction="row"
              spacing={1}
              sx={{
                alignItems: "center",
                justifyContent: "space-between"
              }}>
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{
                  alignItems: "center",
                  flexWrap: "wrap"
                }}>
                <Chip
                  size="small"
                  label={formatGeneratedStyle(generatedAlternatives[selectedAlternativeIndex]?.style ?? 'balanced', t)}
                  color="primary"
                  variant="outlined"
                />
                <Typography variant="subtitle2">
                  {generatedAlternatives[selectedAlternativeIndex]?.sourceName}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={0.5} sx={{
                alignItems: "center"
              }}>
                <IconButton
                  size="small"
                  aria-label={t('map.previousSuggestion')}
                  onClick={() => onCycleAlternative(-1)}
                  color="inherit"
                >
                  <ArrowBackIosNewRoundedIcon fontSize="inherit" />
                </IconButton>
                <IconButton
                  size="small"
                  aria-label={t('map.nextSuggestion')}
                  onClick={() => onCycleAlternative(1)}
                  color="inherit"
                >
                  <ArrowForwardIosRoundedIcon fontSize="inherit" />
                </IconButton>
              </Stack>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {generatedAlternatives[selectedAlternativeIndex]?.strategy}
            </Typography>
            <Stack direction="row" spacing={1} useFlexGap sx={{
              flexWrap: "wrap"
            }}>
              <Chip
                size="small"
                label={`${formatNumber((generatedAlternatives[selectedAlternativeIndex]?.preview.distanceM ?? 0) / 1000)} km`}
                variant="outlined"
              />
              <Chip
                size="small"
                label={`${Math.round(generatedAlternatives[selectedAlternativeIndex]?.preview.elevationGainM ?? 0)} m`}
                variant="outlined"
              />
              <Chip
                size="small"
                label={formatRoutingProfile(generatedAlternatives[selectedAlternativeIndex]?.preview.profile ?? 'safety', t)}
                variant="outlined"
              />
            </Stack>
            <PageDots
              surface="panel"
              count={generatedAlternatives.length}
              current={selectedAlternativeIndex}
              onSelect={onSelectAlternative}
              dotLabel={(index) => t('map.showSuggestion', { index: index + 1 })}
            />
            <Stack
              direction="row"
              spacing={1}
              sx={{
                justifyContent: "center",
                mt: 0.5
              }}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<SaveIcon />}
                onClick={() => {
                  const suggestion = generatedAlternatives[selectedAlternativeIndex];
                  if (!suggestion) return;
                  onSaveAlternative(suggestion);
                }}
                disabled={createRoutePending}
              >
                {t('map.saveSuggestion')}
              </Button>
            </Stack>
          </Stack>
        </MapOverlay>
      ) : null}
    </Box>
  );
}
