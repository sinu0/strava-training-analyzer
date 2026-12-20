import { Box } from '@mui/material';

import { useTokens } from './tokens';

export interface PageDotsProps {
  count: number;
  /** Zero-based current page; drawn as a wider accent bar. */
  current: number;
  /** surface — on a panel or the page (default); media — over photography or a dark media stage. */
  on?: 'surface' | 'media';
}

/** Decorative position of a slide show (season wrapped, gallery pages); the screen announces the position in text if it matters. */
export default function PageDots({ count, current, on = 'surface' }: PageDotsProps) {
  const tokens = useTokens();
  return (
    <Box aria-hidden sx={{ display: 'flex', gap: 0.5 }}>
      {Array.from({ length: count }, (_, index) => (
        <Box key={index} sx={{
          width: index === current ? 24 : 6, height: 6, borderRadius: `${tokens.radius.pill}px`,
          bgcolor: index === current ? 'primary.main' : on === 'media' ? tokens.media.pageDot : tokens.trackBg, transition: tokens.transition,
        }} />
      ))}
    </Box>
  );
}
