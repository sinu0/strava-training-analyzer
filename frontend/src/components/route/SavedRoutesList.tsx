import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import DownloadIcon from '@mui/icons-material/DownloadOutlined';
import { Box, IconButton, List, ListItem, ListItemButton, ListItemText, Stack, Typography } from '@mui/material';

import { routePlannerControlsMessages } from '@/components/route-planner/messages';
import { useTokens } from '@/ui';

import type { PlannedRoute } from '../../types/route';

interface SavedRoutesListProps {
  routes: PlannedRoute[];
  selectedId?: string | null;
  onSelect: (route: PlannedRoute) => void;
  onDelete: (id: string) => void;
  onExportGpx: (id: string) => void;
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h === 0) return `${m} min`;
  return `${h}h ${m}min`;
}

function formatDistance(meters: number): string {
  return `${(meters / 1000).toFixed(1)} km`;
}

export default function SavedRoutesList({
  routes,
  selectedId,
  onSelect,
  onDelete,
  onExportGpx,
}: SavedRoutesListProps) {
  const t = routePlannerControlsMessages.useT();
  const tokens = useTokens();
  if (routes.length === 0) {
    return (
      <Box sx={{ py: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: tokens.type.weight.label }}>{t('savedRoutes.emptyTitle')}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('savedRoutes.emptyDescription')}</Typography>
      </Box>
    );
  }

  return (
    <List dense disablePadding sx={{ maxHeight: 300, overflow: 'auto', '& > li + li': { borderTop: `1px solid ${tokens.surfaceBorder}` } }}>
      {routes.map((route) => (
        <ListItem
          key={route.id}
          disablePadding
          secondaryAction={
            <Stack direction="row">
              <IconButton size="small" onClick={() => onExportGpx(route.id)} aria-label={t('savedRoutes.downloadGpx')} title={t('savedRoutes.downloadGpx')}>
                <DownloadIcon fontSize="small" />
              </IconButton>
              <IconButton size="small" onClick={() => onDelete(route.id)} aria-label={t('savedRoutes.delete')} title={t('savedRoutes.delete')}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Stack>
          }
        >
          <ListItemButton
            selected={route.id === selectedId}
            onClick={() => onSelect(route)}
            sx={{
              borderRadius: `${tokens.radius.control}px`,
              pr: 10, // room for the two secondary actions
            }}
          >
            <ListItemText
              primary={route.name}
              secondary={
                <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 0.25, flexWrap: 'wrap', color: 'text.secondary', '& > span + span::before': { content: '"· "' } }}>
                  <Box component="span">{formatDistance(route.totalDistanceM)}</Box>
                  <Box component="span">{`↑ ${Math.round(route.totalElevationGainM)} m`}</Box>
                  <Box component="span">{formatDuration(route.estimatedTimeSec)}</Box>
                  <Box component="span">{`TSS ${route.estimatedTss}`}</Box>
                </Stack>
              }
              slotProps={{
                secondary: { component: 'div' }
              }}
            />
          </ListItemButton>
        </ListItem>
      ))}
    </List>
  );
}
