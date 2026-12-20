import { Box } from '@mui/material';
import { alpha } from '@mui/material/styles';

import { getAppThemeTokens } from '@/theme/theme';

export interface PageDotsProps {
  count: number;
  /** Zero-based index of the page on screen; it shows as a wider accent pill. */
  current: number;
  /** media — over a photo (default); panel — on a card or map overlay. */
  surface?: 'media' | 'panel';
  /** Makes each dot a button that jumps to its page; needs `dotLabel`. */
  onSelect?: (index: number) => void;
  /** Accessible name of each dot button ("Show suggestion 2"). */
  dotLabel?: (index: number) => string;
}

/** Page indicator of a paged carousel: decorative by default, or clickable dots with `onSelect`. */
export default function PageDots({ count, current, surface = 'media', onSelect, dotLabel }: PageDotsProps) {
  const interactive = onSelect != null;
  return (
    <Box aria-hidden={interactive ? undefined : true} sx={{ display: 'flex', justifyContent: 'center' }}>
      {Array.from({ length: count }, (_, index) => index).map((index) => (
        <Box
          key={`page-${index}`}
          component={interactive ? 'button' : 'span'}
          type={interactive ? 'button' : undefined}
          aria-label={interactive ? dotLabel?.(index) : undefined}
          aria-current={interactive && index === current ? true : undefined}
          onClick={interactive ? () => onSelect(index) : undefined}
          sx={(theme) => {
            const tokens = getAppThemeTokens(theme);
            const rest = surface === 'media' ? tokens.media.pageDot : alpha(theme.palette.text.primary, 0.28);
            return {
              display: 'block', p: 0, border: 0, cursor: interactive ? 'pointer' : 'default',
              width: index === current ? 22 : 8, height: 8, mx: 0.4, borderRadius: `${tokens.radius.pill}px`,
              bgcolor: index === current ? theme.palette.primary.main : rest,
              transition: 'all 0.18s ease',
              '&:focus-visible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
            };
          }}
        />
      ))}
    </Box>
  );
}
