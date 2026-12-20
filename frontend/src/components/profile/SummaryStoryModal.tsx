import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import ArrowForwardIosIcon from '@mui/icons-material/ArrowForwardIos';
import CloseIcon from '@mui/icons-material/Close';
import { Box, Dialog, Fade } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';

import { profileMessages } from '@/features/profile/messages';
import { getAppThemeTokens } from '@/theme/theme';
import { RoundAction, StoryProgress } from '@/ui';

import SummaryStoryContent from './SummaryStoryContent';

import type { WeeklySummary, ReadinessData } from '../../types/analytics';

const TOTAL_SLIDES = 4;
const TICK_INTERVAL_MS = 100;
const TICKS_PER_SLIDE = 50; // 50 × 100ms = 5 s

export interface SummaryStoryModalProps {
  open: boolean;
  onClose: () => void;
  weeklySummaries: WeeklySummary[];
  readiness: ReadinessData | undefined;
  streak: number;
}

export default function SummaryStoryModal({ open, onClose, weeklySummaries, readiness, streak }: SummaryStoryModalProps) {
  const t = profileMessages.useT();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (open) {
      setCurrentSlide(0);
      setProgress(0);
    }
  }, [open]);

  const goNext = useCallback(() => {
    setCurrentSlide((s) => (s + 1) % TOTAL_SLIDES);
    setProgress(0);
  }, []);

  const goPrev = useCallback(() => {
    setCurrentSlide((s) => (s - 1 + TOTAL_SLIDES) % TOTAL_SLIDES);
    setProgress(0);
  }, []);

  // Auto-advance
  useEffect(() => {
    if (!open || paused) return;
    const id = setInterval(() => {
      setProgress((p) => {
        if (p >= TICKS_PER_SLIDE) {
          setCurrentSlide((s) => (s + 1) % TOTAL_SLIDES);
          return 0;
        }
        return p + 1;
      });
    }, TICK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [open, paused, currentSlide]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, goNext, goPrev]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      slotProps={{
        paper: {
          'aria-label': t('story.yourWeek'),
          sx: {
            bgcolor: 'transparent',
            boxShadow: (t) => getAppThemeTokens(t).media.dialogShadow,
            overflow: 'hidden',
            borderRadius: 4,
            height: { xs: '80vh', sm: '85vh' },
            maxHeight: 700,
          },
        }
      }}
    >
      <Box
        sx={{ position: 'relative', height: '100%' }}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 }}>
          <StoryProgress
            total={TOTAL_SLIDES}
            current={currentSlide}
            progress={(progress / TICKS_PER_SLIDE) * 100}
          />
        </Box>

        <RoundAction aria-label={t('story.close')} onClick={onClose} variant="overlay" size="sm" icon={<CloseIcon />} sx={{ position: 'absolute', top: 10, right: 10, zIndex: 20 }} />

        <Fade key={currentSlide} in timeout={300}>
          <Box sx={{ height: '100%' }}>
            <SummaryStoryContent
              slideIndex={currentSlide}
              weeklySummaries={weeklySummaries}
              readiness={readiness}
              streak={streak}
            />
          </Box>
        </Fade>

        <RoundAction aria-label={t('story.back')} onClick={goPrev} variant="overlay" size="sm" icon={<ArrowBackIosNewIcon />} sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', zIndex: 20, left: 8 }} />
        <RoundAction aria-label={t('story.next')} onClick={goNext} variant="overlay" size="sm" icon={<ArrowForwardIosIcon />} sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', zIndex: 20, right: 8 }} />
      </Box>
    </Dialog>
  );
}
