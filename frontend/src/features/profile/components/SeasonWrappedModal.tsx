import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import CloseIcon from '@mui/icons-material/Close';
import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import ScheduleIcon from '@mui/icons-material/Schedule';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import WhatshotIcon from '@mui/icons-material/Whatshot';
import { Box, Button, Dialog, DialogContent, IconButton, Stack, Typography } from '@mui/material';
import { useState, useCallback, useId, type ComponentProps, type ReactNode } from 'react';

import { profileMessages, type ProfileTranslator } from '@/features/profile/messages';
import { useSeasonWrapped, type SeasonWrappedData } from '@/hooks/useSeasonWrapped';
import { PageDots, Panel, StorySlide } from '@/ui';

type SlideId = 'numbers' | 'bestMonth' | 'favoriteTime' | 'records' | 'consistency' | 'average' | 'funFacts';

const SLIDE_IDS: SlideId[] = ['numbers', 'bestMonth', 'favoriteTime', 'records', 'consistency', 'average', 'funFacts'];

const ICONS: Record<SlideId, ReactNode> = {
  numbers: <DirectionsBikeIcon />,
  bestMonth: <CalendarMonthIcon />,
  favoriteTime: <ScheduleIcon />,
  records: <EmojiEventsIcon />,
  consistency: <WhatshotIcon />,
  average: <TrendingUpIcon />,
  funFacts: <AutoAwesomeIcon />,
};

/** The figures of a slide, as the `StorySlide` parts (big value, its caption, small stats, closing note). */
function slideContent(id: SlideId, d: SeasonWrappedData, t: ProfileTranslator): Partial<ComponentProps<typeof StorySlide>> {
  switch (id) {
    case 'numbers':
      return {
        value: `${d.totalKm.toFixed(0)} km`,
        valueCaption: t('wrapped.totalOnBike'),
        stats: [
          { label: t('wrapped.elevation'), value: `${d.totalElevation.toFixed(0)} m` },
          { label: t('wrapped.hours'), value: `${d.totalHours.toFixed(0)} h` },
          { label: t('wrapped.ridesLabel'), value: d.totalRides },
        ],
      };
    case 'bestMonth':
      return { value: d.bestMonth };
    case 'favoriteTime':
      return { value: d.favoriteTime, valueCaption: t('wrapped.favoriteDay', { day: d.favoriteDay }) };
    case 'records':
      return {
        stats: [
          ...(d.longestRideName && d.longestRideKm != null ? [{ label: d.longestRideName, value: `${d.longestRideKm.toFixed(0)} km` }] : []),
          ...(d.mostElevationName && d.mostElevationM != null ? [{ label: d.mostElevationName, value: `${d.mostElevationM.toFixed(0)} m` }] : []),
        ],
      };
    case 'consistency':
      return { value: d.longestStreak, valueCaption: t('wrapped.longestStreak'), note: t('wrapped.activeDays', { count: d.totalActiveDays }) };
    case 'average':
      return { value: `${d.averageKmPerRide.toFixed(0)} km` };
    case 'funFacts':
      return { valueCaption: d.distanceFun, note: d.elevationFun };
  }
}

export default function SeasonWrappedModal({ year, onClose }: { year: number; onClose: () => void }) {
  const t = profileMessages.useT();
  const { data, isLoading } = useSeasonWrapped(year);
  const [slide, setSlide] = useState(0);
  const headingId = useId();

  const goNext = useCallback(() => {
    if (data && slide < SLIDE_IDS.length - 1) setSlide((s) => s + 1);
    else onClose();
  }, [slide, data, onClose]);

  if (isLoading || !data) return null;

  const current = SLIDE_IDS[slide];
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

            <Box sx={{ width: '100%', maxWidth: 520, height: 380 }}>
              <StorySlide
                gradient={SLIDE_IDS.indexOf(current)}
                icon={ICONS[current]}
                eyebrow={t(`wrapped.slides.${current}.title`)}
                caption={t(`wrapped.slides.${current}.subtitle`)}
                {...slideContent(current, data, t)}
              />
            </Box>

            <PageDots count={SLIDE_IDS.length} current={slide} surface="panel" />

            <Button variant="contained" size="large" onClick={goNext} sx={{ minWidth: 200 }}>
              {slide < SLIDE_IDS.length - 1 ? t('wrapped.next') : t('wrapped.close')}
            </Button>
          </Stack>
        </Panel>
      </DialogContent>
    </Dialog>
  );
}
