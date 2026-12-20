import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseIcon from '@mui/icons-material/Close';
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibraryOutlined';
import { Box, Button, Dialog, Stack, Typography } from '@mui/material';
import { forwardRef, useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { profileMessages } from '@/features/profile/messages';
import { useRecentActivities } from '@/hooks/useAnalytics';
import { getLocale } from '@/i18n';
import { getAppThemeTokens } from '@/theme/theme';
import type { ActivitySummary } from '@/types/activity';
import { GlassStat, MediaCaption, PageDots, PhotoTile, RoundAction, StatusList, StatusRow } from '@/ui';
import { formatDistance, formatDuration } from '@/utils/formatters';

import type { TransitionProps } from '@mui/material/transitions';

const PAGE_SIZE = 12;

interface PhotoItem {
  url: string;
  activityId: string;
  title: string;
  startedAt?: string;
  activity: ActivitySummary;
}

const NoTransition = forwardRef(function NoTransition(
  props: TransitionProps & { children?: React.ReactElement<unknown> },
  ref,
) {
  const { children } = props;
  void ref;
  return children ?? null;
});

function buildPhotoList(activities: ActivitySummary[]): PhotoItem[] {
  return activities.flatMap((activity) =>
    (activity.photoUrls ?? []).map((url) => ({
      url,
      activityId: activity.id,
      title: activity.name,
      startedAt: activity.startedAt,
      activity,
    })),
  );
}

function formatStartedAt(value?: string) {
  if (!value) {
    return null;
  }

  return new Date(value).toLocaleString(getLocale());
}

function Stat({ label, value }: { label: string; value: string | null }) {
  return value ? <GlassStat label={label} value={value} /> : null;
}

export default function ProfileGallery() {
  const { data: activities = [] } = useRecentActivities(200);
  const navigate = useNavigate();
  const t = profileMessages.useT();
  const [page, setPage] = useState(0);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const photos = useMemo(() => buildPhotoList(activities), [activities]);
  const totalPages = Math.max(1, Math.ceil(photos.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const paged = photos.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const currentPhoto = openIndex === null ? null : photos[openIndex] ?? null;

  const openLightbox = useCallback((index: number) => {
    setOpenIndex(index);
  }, []);

  const closeLightbox = useCallback(() => {
    setOpenIndex(null);
  }, []);

  const goToActivity = useCallback((activityId?: string) => {
    if (activityId) {
      navigate(`/activities/${activityId}`);
    }
  }, [navigate]);

  const showPrevPhoto = useCallback(() => {
    setOpenIndex((value) => {
      if (value === null || photos.length === 0) {
        return value;
      }
      return (value - 1 + photos.length) % photos.length;
    });
  }, [photos.length]);

  const showNextPhoto = useCallback(() => {
    setOpenIndex((value) => {
      if (value === null || photos.length === 0) {
        return value;
      }
      return (value + 1) % photos.length;
    });
  }, [photos.length]);

  if (photos.length === 0) {
    return (
      <StatusList>
        <StatusRow icon={<PhotoLibraryIcon />} label={t('gallery.emptyTitle')} description={t('gallery.emptyDescription')} />
      </StatusList>
    );
  }

  return (
    <Box>
      <Box sx={{ position: 'relative', mb: 2 }}>
        <RoundAction
          aria-label={t('gallery.previousPage')}
          disabled={currentPage === 0}
          onClick={() => setPage((value) => Math.max(0, value - 1))}
          variant="overlay"
          size="md"
          icon={<ChevronLeftIcon />}
          sx={{ position: 'absolute', left: -8, top: '40%', zIndex: 5 }}
        />

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
            gap: 1,
            px: 4,
          }}
        >
          {paged.map((photo, index) => {
            const globalIndex = index + currentPage * PAGE_SIZE;

            return (
              <PhotoTile
                key={`${photo.activityId}-${globalIndex}`}
                data-testid={`profile-photo-${globalIndex}`}
                aria-label={t('gallery.openPhoto', { title: photo.title })}
                onClick={() => openLightbox(globalIndex)}
                src={photo.url}
                caption={photo.title}
              />
            );
          })}
        </Box>

        <RoundAction
          aria-label={t('gallery.nextPage')}
          disabled={currentPage >= totalPages - 1}
          onClick={() => setPage((value) => Math.min(totalPages - 1, value + 1))}
          variant="overlay"
          size="md"
          icon={<ChevronRightIcon />}
          sx={{ position: 'absolute', right: -8, top: '40%', zIndex: 5 }}
        />

        {photos.length > PAGE_SIZE && (
          <Box sx={{ mt: 1 }}>
            <PageDots count={totalPages} current={currentPage} />
          </Box>
        )}
      </Box>

      {photos.length > PAGE_SIZE && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
          <Stack direction="row" spacing={1} sx={{
            alignItems: "center"
          }}>
            <Button disabled={currentPage === 0} onClick={() => setPage((value) => Math.max(0, value - 1))} size="small">
              {t('gallery.previous')}
            </Button>
            <Typography color="text.secondary">
              {currentPage + 1} / {totalPages}
            </Typography>
            <Button disabled={currentPage >= totalPages - 1} onClick={() => setPage((value) => Math.min(totalPages - 1, value + 1))} size="small">
              {t('gallery.next')}
            </Button>
          </Stack>
        </Box>
      )}

      <Dialog
        open={openIndex !== null}
        onClose={closeLightbox}
        fullScreen
        keepMounted
        slots={{
          transition: NoTransition
        }}
        slotProps={{
          paper: {
            sx: {
              bgcolor: (t) => getAppThemeTokens(t).media.backdrop,
              backgroundImage: 'none',
            },
          }
        }}
      >
        {!!currentPhoto && (
          <Box sx={{ position: 'relative', height: '100vh', overflow: 'hidden' }}>
            <RoundAction aria-label={t('gallery.close')} onClick={closeLightbox} variant="overlay" size="md" icon={<CloseIcon />} sx={{ position: 'absolute', top: 12, right: 12, zIndex: 10 }} />
            <RoundAction aria-label={t('gallery.previousPhoto')} onClick={showPrevPhoto} variant="overlay" size="md" icon={<ChevronLeftIcon />} sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', zIndex: 10 }} />
            <RoundAction aria-label={t('gallery.nextPhoto')} onClick={showNextPhoto} variant="overlay" size="md" icon={<ChevronRightIcon />} sx={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', zIndex: 10 }} />

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', px: { xs: 2, md: 10 }, pb: { xs: 18, md: 16 } }}>
              <Box
                component="img"
                src={currentPhoto.url}
                alt={currentPhoto.title}
                sx={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            </Box>

            <MediaCaption
              title={currentPhoto.title}
              subtitle={currentPhoto.startedAt ? formatStartedAt(currentPhoto.startedAt) : undefined}
              action={(
                <Button variant="contained" size="small" onClick={() => goToActivity(currentPhoto.activityId)}>
                  {t('gallery.openActivity')}
                </Button>
              )}
            >
              <Stat label={t('gallery.distance')} value={currentPhoto.activity.distanceM ? formatDistance(currentPhoto.activity.distanceM) : null} />
              <Stat label={t('gallery.time')} value={currentPhoto.activity.movingTimeSec ? formatDuration(currentPhoto.activity.movingTimeSec) : null} />
              <Stat label={t('gallery.avgPower')} value={currentPhoto.activity.avgPowerW ? `${Math.round(currentPhoto.activity.avgPowerW)} W` : null} />
              <Stat label={t('gallery.avgHr')} value={currentPhoto.activity.avgHeartrate ? `${Math.round(currentPhoto.activity.avgHeartrate)} bpm` : null} />
            </MediaCaption>
          </Box>
        )}
      </Dialog>
    </Box>
  );
}
