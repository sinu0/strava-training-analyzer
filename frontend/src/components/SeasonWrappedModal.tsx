import CloseIcon from '@mui/icons-material/Close';
import { Box, Button, Chip, Dialog, DialogContent, IconButton, Stack, Typography } from '@mui/material';
import { useState, useCallback, useId } from 'react';

import { profileMessages, type ProfileTranslator } from '@/features/profile/messages';
import { useSeasonWrapped, type SeasonWrappedData } from '@/hooks/useSeasonWrapped';
import { PageDots, Panel } from '@/ui';

type SlideId = 'numbers' | 'bestMonth' | 'favoriteTime' | 'records' | 'consistency' | 'average' | 'funFacts';

interface Slide {
  id: SlideId;
  render: (data: SeasonWrappedData, t: ProfileTranslator) => React.ReactNode;
}

const SLIDES: Slide[] = [
  {
    id: 'numbers',
    render: (d, t) => (
      <Stack spacing={1} sx={{
        alignItems: "center"
      }}>
        <Typography color="primary.main" variant="h3">{d.totalKm.toFixed(0)} km</Typography>
        <Typography color="text.secondary" variant="body2">{t('wrapped.totalOnBike')}</Typography>
        <Stack direction="row" spacing={2}>
          <Chip label={`${d.totalElevation.toFixed(0)} m ↑`} variant="outlined" />
          <Chip label={`${d.totalHours.toFixed(0)} h`} variant="outlined" />
          <Chip label={t('wrapped.rides', { count: d.totalRides })} variant="outlined" />
        </Stack>
      </Stack>
    ),
  },
  {
    id: 'bestMonth',
    render: (d) => (
      <Typography color="secondary.main" variant="h4">{d.bestMonth}</Typography>
    ),
  },
  {
    id: 'favoriteTime',
    render: (d, t) => (
      <Stack spacing={1} sx={{
        alignItems: "center"
      }}>
        <Chip label={d.favoriteTime} size="medium" color="primary" />
        <Typography color="text.secondary" variant="body2">{t('wrapped.favoriteDay', { day: d.favoriteDay })}</Typography>
      </Stack>
    ),
  },
  {
    id: 'records',
    render: (d) => (
      <Stack
        spacing={1.5}
        sx={{
          alignItems: "center",
          width: "100%"
        }}>
        {!!d.longestRideName && (
          <Box sx={{ textAlign: 'center' }}>
            <Typography color="warning.main" variant="h5">{d.longestRideKm?.toFixed(0)} km</Typography>
            <Typography color="text.secondary" variant="caption">{d.longestRideName}</Typography>
          </Box>
        )}
        {!!d.mostElevationName && (
          <Box sx={{ textAlign: 'center' }}>
            <Typography color="error.main" variant="h5">{d.mostElevationM?.toFixed(0)} m</Typography>
            <Typography color="text.secondary" variant="caption">{d.mostElevationName}</Typography>
          </Box>
        )}
      </Stack>
    ),
  },
  {
    id: 'consistency',
    render: (d, t) => (
      <Stack spacing={1} sx={{
        alignItems: "center"
      }}>
        <Typography color="success.main" variant="h3">{d.longestStreak}</Typography>
        <Typography color="text.secondary" variant="body2">{t('wrapped.longestStreak')}</Typography>
        <Chip label={t('wrapped.activeDays', { count: d.totalActiveDays })} variant="outlined" />
      </Stack>
    ),
  },
  {
    id: 'average',
    render: (d) => (
      <Typography color="info.main" variant="h4">{d.averageKmPerRide.toFixed(0)} km</Typography>
    ),
  },
  {
    id: 'funFacts',
    render: (d) => (
      <Stack spacing={1.5} sx={{
        alignItems: "center"
      }}>
        <Chip label={d.distanceFun} color="primary" variant="outlined" />
        <Chip label={d.elevationFun} color="secondary" variant="outlined" />
      </Stack>
    ),
  },
];

export default function SeasonWrappedModal({ year, onClose }: { year: number; onClose: () => void }) {
  const t = profileMessages.useT();
  const { data, isLoading } = useSeasonWrapped(year);
  const [slide, setSlide] = useState(0);
  const headingId = useId();

  const goNext = useCallback(() => {
    if (data && slide < SLIDES.length - 1) setSlide((s) => s + 1);
    else onClose();
  }, [slide, data, onClose]);

  if (isLoading || !data) return null;

  const current = SLIDES[slide];
  if (!current) return null;

  return (
    <Dialog open fullScreen onClose={onClose} aria-labelledby={headingId}>
      <DialogContent sx={{ display: 'flex', p: { xs: 1.5, sm: 3 } }}>
        <Panel variant="hero" sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <IconButton aria-label={t('wrapped.close')} onClick={onClose} sx={{ position: 'absolute', top: 16, right: 16 }}>
            <CloseIcon />
          </IconButton>
          <Stack spacing={3} sx={{ alignItems: 'center', textAlign: 'center', py: 4 }}>

            <Typography color="text.secondary" id={headingId} variant="eyebrow" component="h2">
              {t('wrapped.heading', { year: data.year })}
            </Typography>

            <Box sx={{ minHeight: 160, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 1 }}>
              <Typography color="text.secondary" variant="subtitle1">
                {t(`wrapped.slides.${current.id}.subtitle`)}
              </Typography>
              <Typography variant="h4" component="p">{t(`wrapped.slides.${current.id}.title`)}</Typography>
              <Box sx={{ mt: 2 }}>{current.render(data, t)}</Box>
            </Box>

            <PageDots count={SLIDES.length} current={slide} surface="panel" />

            <Button variant="contained" size="large" onClick={goNext} sx={{ minWidth: 200 }}>
              {slide < SLIDES.length - 1 ? t('wrapped.next') : t('wrapped.close')}
            </Button>
          </Stack>
        </Panel>
      </DialogContent>
    </Dialog>
  );
}
