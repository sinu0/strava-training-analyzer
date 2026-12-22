import AltRouteRoundedIcon from '@mui/icons-material/AltRouteRounded';
import BookmarksOutlinedIcon from '@mui/icons-material/BookmarksOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweepOutlined';
import DownloadIcon from '@mui/icons-material/DownloadOutlined';
import EditRoadRoundedIcon from '@mui/icons-material/EditRoadRounded';
import LandscapeOutlinedIcon from '@mui/icons-material/LandscapeOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import UndoIcon from '@mui/icons-material/Undo';
import { Box, Button, CircularProgress, IconButton, Stack, TextField, Typography } from '@mui/material';
import { useRef, useState } from 'react';

import ConfirmDialog from '@/components/common/ConfirmDialog';
import { routePlannerControlsMessages } from '@/features/routes/messages';
import type { PlannedRoute } from '@/types/route';
import { DataTable, EmptyState, EmptyValue, KeyNumbersBand, PageHeader, Panel } from '@/ui';

import { RouteGeneratorPanel, RoutePreferencesPanel, type RouteGeneratorPanelProps, type RoutePreferencesPanelProps } from './RoutePlannerControls';
import { buildRouteSummary, toSavedRouteRows } from './routePlannerModel';

import type { RoutePlanner } from './useRoutePlannerState';
import type { ReactNode } from 'react';

/** The planner state the view reads (the map gets the rest through its own slot). */
export type RoutePlannerViewState = RouteGeneratorPanelProps & RoutePreferencesPanelProps & Pick<RoutePlanner,
  'waypoints' | 'routeName' | 'routeDesc' | 'isRouting' | 'createRoutePending' | 'totalDistance' | 'totalGain' | 'estimatedTimeSec'
  | 'estimatedTss' | 'routeProviderLabel' | 'routeWeatherStops' | 'savedRoutes' | 'routesLoading' | 'selectedRouteId'
  | 'setRouteName' | 'setRouteDesc' | 'handleUndo' | 'handleClear' | 'handleSave' | 'handleSelectRoute' | 'handleDeleteRoute' | 'handleExportGpx'>;

export interface RoutePlannerViewProps {
  planner: RoutePlannerViewState;
  /** Route map with waypoints, alternatives and overlays; fills its box. */
  map: ReactNode;
  /** Elevation profile linked to the map by hover. */
  elevation: ReactNode;
  /** Mobile shortcut pin beside the title. */
  pin?: ReactNode;
}

const GAP = 2;

/**
 * Route planner on the ride detail pattern: header, the drawn route's key numbers band, map, elevation and saved routes on the left and
 * the generator, route and preferences panels on the right. Props only — `RoutePlannerPage` passes `useRoutePlannerState`.
 */
export default function RoutePlannerView({ planner: p, map, elevation, pin }: RoutePlannerViewProps) {
  const t = routePlannerControlsMessages.useT();
  const mapRef = useRef<HTMLDivElement>(null);
  const [deleting, setDeleting] = useState<PlannedRoute | null>(null);
  const count = p.waypoints.length;
  const summary = count >= 2 ? buildRouteSummary({
    totalDistance: p.totalDistance, totalGain: p.totalGain, estimatedTimeSec: p.estimatedTimeSec, estimatedTss: p.estimatedTss,
    routePreview: p.routePreview, routeProviderLabel: p.routeProviderLabel, generationInfo: p.generationInfo,
    showWeather: p.showWeather, weatherStopCount: p.routeWeatherStops.length, isRouting: p.isRouting,
  }, t) : null;
  const byId = new Map(p.savedRoutes.map((route) => [route.id, route]));

  return (
    <Stack spacing={GAP}>
      <PageHeader icon={<AltRouteRoundedIcon />} eyebrow={t('page.eyebrow')} title={t('page.title')} description={t('page.description')} actions={pin} />
      {summary ? (
        <Stack spacing={1}>
          <KeyNumbersBand ariaLabel={t('stats.title')} items={summary.keyNumbers.map((k) => ({
            key: k.key, label: k.label, value: k.value ?? <EmptyValue label={t('stats.noTss')} />, tone: k.primary ? 'primary' : undefined,
          }))} />
          {[...(summary.details ? [{ key: 'details', text: summary.details }] : []), ...summary.notes].map((note) => (
            <Typography key={note.key} variant="body2">{note.text}</Typography>
          ))}
        </Stack>
      ) : null}
      <Box sx={{ display: 'grid', gap: GAP, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 400px' } }}>
        <Stack spacing={GAP} sx={{ minWidth: 0 }}>
          <Panel sx={{ p: 0, overflow: 'hidden' }}><Box ref={mapRef} sx={{ scrollMarginTop: 72, height: { xs: 420, lg: 600 } }}>{map}</Box></Panel>
          <Panel title={t('elevation.title')} icon={<LandscapeOutlinedIcon />} iconTone="primary">{elevation}</Panel>
          <Panel title={t('page.savedRoutesTitle')} description={p.savedRoutes.length ? t('savedRoutes.hint') : undefined} icon={<BookmarksOutlinedIcon />} iconTone="primary">
            {p.routesLoading ? <CircularProgress size={20} /> : p.savedRoutes.length === 0 ? (
              <EmptyState title={t('savedRoutes.emptyTitle')} description={t('savedRoutes.emptyDescription')} />
            ) : (
              <Box sx={{ maxHeight: 320, overflowY: 'auto' }}>
                <DataTable ariaLabel={t('page.savedRoutesTitle')} hideHeader columns={[
                  { key: 'name', label: t('page.savedRoutesTitle') }, { key: 'actions', label: t('savedRoutes.actions'), align: 'right' },
                ]} rows={toSavedRouteRows(p.savedRoutes).map((row) => ({
                  id: row.id,
                  highlight: row.id === p.selectedRouteId,
                  onClick: () => {
                    const route = byId.get(row.id);
                    if (!route) return;
                    p.handleSelectRoute(route);
                    // on a phone the map is a screen above the list
                    mapRef.current?.scrollIntoView({ block: 'nearest' });
                  },
                  cells: {
                    name: <Box sx={{ whiteSpace: 'normal' }}>{row.name}<Typography variant="caption" component="div">{row.meta}</Typography></Box>,
                    actions: (
                      <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                        <IconButton size="small" onClick={() => p.handleExportGpx(row.id)} aria-label={t('savedRoutes.downloadGpx')} title={t('savedRoutes.downloadGpx')}>
                          <DownloadIcon fontSize="small" />
                        </IconButton>
                        <IconButton size="small" onClick={() => setDeleting(byId.get(row.id) ?? null)} aria-label={t('savedRoutes.delete')} title={t('savedRoutes.delete')}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    ),
                  },
                }))} />
              </Box>
            )}
          </Panel>
        </Stack>
        <Stack spacing={GAP} sx={{ minWidth: 0 }}>
          <RouteGeneratorPanel {...p} />
          <Panel title={t('controls.newRouteTitle')} description={t('controls.clickHint')} icon={<EditRoadRoundedIcon />} iconTone="primary">
            <Stack spacing={1.5} sx={{ mt: 2 }}>
              <TextField size="small" label={t('controls.routeNameLabel')} value={p.routeName} onChange={(e) => p.setRouteName(e.target.value)} fullWidth />
              <TextField size="small" label={t('controls.routeDescLabel')} value={p.routeDesc} onChange={(e) => p.setRouteDesc(e.target.value)} fullWidth multiline maxRows={2} />
            </Stack>
            <Stack direction="row" spacing={1} sx={{ mt: 1.5, alignItems: 'center' }}>
              <Button size="small" startIcon={<UndoIcon />} onClick={p.handleUndo} disabled={count === 0}>{t('controls.undo')}</Button>
              <Button size="small" startIcon={<DeleteSweepIcon />} onClick={p.handleClear} disabled={count === 0}>{t('controls.clear')}</Button>
              <Box sx={{ flex: 1 }} />
              <Button variant="outlined" startIcon={p.isRouting ? <CircularProgress size={14} color="inherit" /> : <SaveOutlinedIcon />}
                onClick={p.handleSave} disabled={!p.routeName.trim() || count < 2 || p.createRoutePending}>
                {t('controls.save')}
              </Button>
            </Stack>
          </Panel>
          <RoutePreferencesPanel {...p} />
        </Stack>
      </Box>
      {deleting ? (
        <ConfirmDialog
          open
          title={t('savedRoutes.confirmDeleteTitle')}
          message={t('savedRoutes.confirmDelete', { name: deleting.name })}
          confirmLabel={t('savedRoutes.delete')}
          onConfirm={() => { p.handleDeleteRoute(deleting.id); setDeleting(null); }}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </Stack>
  );
}
