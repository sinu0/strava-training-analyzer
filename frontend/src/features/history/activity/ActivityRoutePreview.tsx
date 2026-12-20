import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import { Skeleton, Stack, Typography } from '@mui/material';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { activityMessages } from '@/features/history/activityMessages';
import MapFrame from '@/ui/MapFrame';
import MapOverlay from '@/ui/MapOverlay';

const ActivityMap = lazy(() => import('@/features/history/map/ActivityMap'));

interface ActivityRoutePreviewProps {
  activityName: string;
  summaryPolyline?: string | null;
  height?: number | string;
  priority?: boolean;
  showEmptyState?: boolean;
}

export default function ActivityRoutePreview({
  activityName,
  summaryPolyline,
  height = 210,
  priority = false,
  showEmptyState = true,
}: ActivityRoutePreviewProps) {
  const t = activityMessages.useT();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(
    priority || typeof IntersectionObserver === 'undefined',
  );
  const hasRoute = Boolean(summaryPolyline?.trim());

  useEffect(() => {
    if (visible || !hasRoute || !rootRef.current || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '420px 0px' },
    );
    observer.observe(rootRef.current);
    return () => observer.disconnect();
  }, [hasRoute, visible]);

  if (!hasRoute && !showEmptyState) return null;

  return (
    <MapFrame
      ref={rootRef}
      role="img"
      aria-label={t('routePreview.mapAriaLabel', { name: activityName })}
      data-map-overlay="none"
      surface="page"
      sx={{
        position: 'relative',
        height,
        minHeight: typeof height === 'number' ? height : 160,
        overflow: 'hidden',
        isolation: 'isolate',
      }}
    >
      {hasRoute ? (
        visible ? (
          <Suspense fallback={<Skeleton variant="rectangular" width="100%" height="100%" animation="wave" />}>
            <ActivityMap
              summaryPolyline={summaryPolyline}
              minHeight={0}
              interactive={false}
              showAttribution={false}
              preview
            />
          </Suspense>
        ) : (
          <Skeleton variant="rectangular" width="100%" height="100%" animation="wave" />
        )
      ) : (
        <Stack
          spacing={1}
          sx={{
            alignItems: "center",
            justifyContent: "center",
            height: '100%',
          }}>
          <RouteOutlinedIcon fontSize="large" color="disabled" />
          <Typography color="text.secondary" variant="caption">{t('noRoute')}</Typography>
        </Stack>
      )}

      {hasRoute ? (
        <MapOverlay placement="bottom-left" shape="pill">
          <MapOutlinedIcon fontSize="inherit" color="primary" />
          <Typography variant="caption">{t('routePreview.gpsBadge')}</Typography>
        </MapOverlay>
      ) : null}
    </MapFrame>
  );
}
