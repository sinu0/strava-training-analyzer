import { Box, Typography } from '@mui/material';

import { getAppThemeTokens } from '@/theme/theme';

import type { ReactNode } from 'react';

export interface StorySlideStat {
  /** Also the React key, so unique within a slide. */
  label: string;
  value: ReactNode;
}

export interface StorySlideProps {
  /** Index into `tokens.media.storyGradients` (wraps around). */
  gradient: number;
  icon: ReactNode;
  /** Gold icon for the celebration slide; otherwise a quiet white one. */
  highlightIcon?: boolean;
  eyebrow: ReactNode;
  /** Small line under the eyebrow, e.g. the week's date range. */
  caption?: ReactNode;
  /** The slide's big figure. */
  value?: ReactNode;
  valueCaption?: ReactNode;
  stats?: StorySlideStat[];
  /** Closing sentence under everything else. */
  note?: ReactNode;
}

/** Full-bleed slide of the weekly summary story: gradient, icon, spaced eyebrow, one big figure and a row of small ones. */
export default function StorySlide({ gradient, icon, highlightIcon = false, eyebrow, caption, value, valueCaption, stats, note }: StorySlideProps) {
  return (
    <Box
      sx={(theme) => {
        const media = getAppThemeTokens(theme).media;
        return {
          height: '100%', background: media.storyGradients[gradient % media.storyGradients.length], color: media.ink,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', px: 4, gap: 2.5, pt: 4,
        };
      }}
    >
      <Box aria-hidden sx={(theme) => { const tokens = getAppThemeTokens(theme); return { display: 'flex', color: highlightIcon ? tokens.status.sunny : tokens.media.inkMuted, '& svg': { fontSize: highlightIcon ? 68 : 52 } }; }}>
        {icon}
      </Box>
      <Typography variant="eyebrow" sx={(theme) => ({ color: getAppThemeTokens(theme).media.inkMuted, letterSpacing: '0.3em' })}>{eyebrow}</Typography>
      {caption ? <Typography variant="body2" sx={(theme) => ({ color: getAppThemeTokens(theme).media.inkQuiet, mt: -1 })}>{caption}</Typography> : null}
      {value != null || valueCaption ? (
        <Box>
          {value != null ? <Typography variant="hero" component="p" sx={{ fontSize: { xs: '2.5rem', sm: '3.25rem' }, color: 'inherit' }}>{value}</Typography> : null}
          {valueCaption ? <Typography variant="eyebrow" sx={(theme) => ({ color: getAppThemeTokens(theme).media.inkQuiet, letterSpacing: '0.08em', mt: 1 })}>{valueCaption}</Typography> : null}
        </Box>
      ) : null}
      {stats?.length ? (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 1, rowGap: 1.5, mt: 0.5 }}>
          {stats.map((stat) => (
            <Box key={stat.label} sx={{ px: 1 }}>
              <Typography variant="h3" component="p" sx={{ color: 'inherit', lineHeight: 1, whiteSpace: 'nowrap' }}>{stat.value}</Typography>
              <Typography variant="overline" sx={(theme) => ({ display: 'block', color: getAppThemeTokens(theme).media.inkQuiet, mt: 0.5 })}>{stat.label}</Typography>
            </Box>
          ))}
        </Box>
      ) : null}
      {note ? <Typography variant="body2" sx={(theme) => ({ color: getAppThemeTokens(theme).media.inkQuiet, mt: 1, maxWidth: 260 })}>{note}</Typography> : null}
    </Box>
  );
}

export interface StoryProgressProps {
  total: number;
  /** Index of the slide on screen; earlier slides are full, later ones empty. */
  current: number;
  /** 0–100, how far the current slide has run. */
  progress: number;
}

/** Thin segmented bar at the top of a story, one segment per slide. */
export function StoryProgress({ total, current, progress }: StoryProgressProps) {
  return (
    <Box aria-hidden sx={{ display: 'flex', gap: 0.5, px: 2, pt: 1.5, width: '100%' }}>
      {Array.from({ length: total }, (_, i) => (
        <Box key={i} sx={(theme) => ({ flex: 1, height: 3, borderRadius: 1.5, bgcolor: getAppThemeTokens(theme).media.inkDisabled, overflow: 'hidden' })}>
          <Box
            sx={(theme) => ({
              height: '100%', borderRadius: 1.5, bgcolor: getAppThemeTokens(theme).media.ink,
              width: `${i < current ? 100 : i === current ? progress : 0}%`,
              transition: i === current ? 'width 0.1s linear' : 'none',
            })}
          />
        </Box>
      ))}
    </Box>
  );
}
