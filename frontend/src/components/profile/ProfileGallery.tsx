import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseIcon from '@mui/icons-material/Close';
import PhotoLibraryIcon from '@mui/icons-material/PhotoLibraryOutlined';
import {
  Box,
  Button,
  Dialog,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { forwardRef, useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { profileMessages } from '@/components/profile/messages';
import { useRecentActivities } from '@/hooks/useAnalytics';
import { getLocale } from '@/i18n';
import { getAppThemeTokens } from '@/theme/theme';
import type { ActivitySummary } from '@/types/activity';
import { StatusList, StatusRow } from '@/ui';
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
  if (!value) {
    return null;
  }

  return (
    <Box
      sx={{
        border: (t) => `1px solid ${getAppThemeTokens(t).media.hairline}`,
        borderRadius: 999,
        px: 1.25,
        py: 0.5,
        bgcolor: (t) => getAppThemeTokens(t).media.surface,
      }}
    >
      <Typography sx={{ color: (t) => getAppThemeTokens(t).media.inkMuted, fontSize: '0.72rem' }}>
        {label}
      </Typography>
      <Typography sx={{ color: 'white', fontSize: '0.82rem', fontWeight: 600 }}>
        {value}
      </Typography>
    </Box>
  );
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
        <IconButton
          aria-label={t('gallery.previousPage')}
          disabled={currentPage === 0}
          onClick={() => setPage((value) => Math.max(0, value - 1))}
          sx={{
            position: 'absolute',
            left: -8,
            top: '40%',
            zIndex: 5,
            bgcolor: (t) => getAppThemeTokens(t).media.control,
            color: 'white',
            '&.Mui-disabled': { color: (t) => getAppThemeTokens(t).media.inkDisabled, bgcolor: (t) => getAppThemeTokens(t).media.controlDisabled },
          }}
        >
          <ChevronLeftIcon />
        </IconButton>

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
              <Box
                key={`${photo.activityId}-${globalIndex}`}
                component="button"
                type="button"
                data-testid={`profile-photo-${globalIndex}`}
                aria-label={t('gallery.openPhoto', { title: photo.title })}
                onClick={() => openLightbox(globalIndex)}
                sx={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '1 / 1',
                  p: 0,
                  border: (t) => `1px solid ${getAppThemeTokens(t).media.hairline}`,
                  borderRadius: 3,
                  overflow: 'hidden',
                  cursor: 'pointer',
                  bgcolor: (t) => getAppThemeTokens(t).media.thumbnailBg,
                  appearance: 'none',
                  transition: 'transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease',
                  '&:hover': {
                    transform: 'translateY(-2px)',
                    borderColor: (t) => alpha(t.palette.primary.main, 0.55),
                    boxShadow: (t) => getAppThemeTokens(t).cardShadowHover,
                  },
                  '&:focus-visible': {
                    outline: (t) => `2px solid ${t.palette.primary.main}`,
                    outlineOffset: 2,
                  },
                }}
              >
                <Box
                  component="img"
                  src={photo.url}
                  alt="" // the tile caption below already names the photo
                  loading="lazy"
                  sx={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                    pointerEvents: 'none',
                  }}
                />

                <Box
                  sx={{
                    position: 'absolute',
                    inset: 'auto 0 0 0',
                    px: 1,
                    py: 0.75,
                    background: (t) => getAppThemeTokens(t).media.fadeBottom,
                    textAlign: 'left',
                  }}
                >
                  <Typography
                    sx={{
                      color: 'white',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {photo.title}
                  </Typography>
                </Box>
              </Box>
            );
          })}
        </Box>

        <IconButton
          aria-label={t('gallery.nextPage')}
          disabled={currentPage >= totalPages - 1}
          onClick={() => setPage((value) => Math.min(totalPages - 1, value + 1))}
          sx={{
            position: 'absolute',
            right: -8,
            top: '40%',
            zIndex: 5,
            bgcolor: (t) => getAppThemeTokens(t).media.control,
            color: 'white',
            '&.Mui-disabled': { color: (t) => getAppThemeTokens(t).media.inkDisabled, bgcolor: (t) => getAppThemeTokens(t).media.controlDisabled },
          }}
        >
          <ChevronRightIcon />
        </IconButton>

        {photos.length > PAGE_SIZE && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1 }}>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
              <Box
                key={`page-${pageNumber}`}
                sx={{
                  width: pageNumber - 1 === currentPage ? 22 : 8,
                  height: 8,
                  borderRadius: 999,
                  bgcolor: pageNumber - 1 === currentPage ? 'primary.main' : (t) => getAppThemeTokens(t).media.pageDot,
                  mx: 0.4,
                  transition: 'all 0.18s ease',
                }}
              />
            ))}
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
            <Typography sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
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
            <IconButton
              aria-label={t('gallery.close')}
              onClick={closeLightbox}
              sx={{ position: 'absolute', top: 12, right: 12, color: 'white', zIndex: 10 }}
            >
              <CloseIcon />
            </IconButton>

            <IconButton
              aria-label={t('gallery.previousPhoto')}
              onClick={showPrevPhoto}
              sx={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'white',
                zIndex: 10,
                bgcolor: (t) => getAppThemeTokens(t).media.control,
              }}
            >
              <ChevronLeftIcon />
            </IconButton>

            <IconButton
              aria-label={t('gallery.nextPhoto')}
              onClick={showNextPhoto}
              sx={{
                position: 'absolute',
                right: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'white',
                zIndex: 10,
                bgcolor: (t) => getAppThemeTokens(t).media.control,
              }}
            >
              <ChevronRightIcon />
            </IconButton>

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

            <Box
              sx={{
                position: 'absolute',
                inset: 'auto 0 0 0',
                px: { xs: 2, md: 3 },
                py: 2,
                background: (t) => getAppThemeTokens(t).media.fadeBottomStrong,
              }}
            >
              <Stack
                direction={{ xs: 'column', md: 'row' }}
                spacing={2}
                sx={{
                  justifyContent: "space-between",
                  alignItems: { xs: 'flex-start', md: 'flex-end' }
                }}>
                <Box>
                  <Typography variant="h6" sx={{ color: 'white', fontWeight: 700 }}>
                    {currentPhoto.title}
                  </Typography>
                  {!!currentPhoto.startedAt && (
                    <Typography sx={{ color: (t) => getAppThemeTokens(t).media.inkMuted, fontSize: '0.85rem', mt: 0.5 }}>
                      {formatStartedAt(currentPhoto.startedAt)}
                    </Typography>
                  )}

                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{
                      flexWrap: "wrap",
                      mt: 1.5
                    }}>
                    <Stat label={t('gallery.distance')} value={currentPhoto.activity.distanceM ? formatDistance(currentPhoto.activity.distanceM) : null} />
                    <Stat label={t('gallery.time')} value={currentPhoto.activity.movingTimeSec ? formatDuration(currentPhoto.activity.movingTimeSec) : null} />
                    <Stat label={t('gallery.avgPower')} value={currentPhoto.activity.avgPowerW ? `${Math.round(currentPhoto.activity.avgPowerW)} W` : null} />
                    <Stat label={t('gallery.avgHr')} value={currentPhoto.activity.avgHeartrate ? `${Math.round(currentPhoto.activity.avgHeartrate)} bpm` : null} />
                  </Stack>
                </Box>

                <Button
                  variant="contained"
                  size="small"
                  onClick={() => goToActivity(currentPhoto.activityId)}
                >
                  {t('gallery.openActivity')}
                </Button>
              </Stack>
            </Box>
          </Box>
        )}
      </Dialog>
    </Box>
  );
}
