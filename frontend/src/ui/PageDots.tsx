import { Box } from '@mui/material';

import { getAppThemeTokens } from '@/theme/theme';

export interface PageDotsProps {
  count: number;
  /** Zero-based index of the page on screen; it shows as a wider accent pill. */
  current: number;
}

/** Decorative page indicator of a paged carousel; pair it with real previous/next controls. */
export default function PageDots({ count, current }: PageDotsProps) {
  return (
    <Box aria-hidden sx={{ display: 'flex', justifyContent: 'center' }}>
      {Array.from({ length: count }, (_, index) => index).map((index) => (
        <Box
          key={`page-${index}`}
          sx={(theme) => ({
            width: index === current ? 22 : 8, height: 8, mx: 0.4, borderRadius: `${getAppThemeTokens(theme).radius.pill}px`,
            bgcolor: index === current ? theme.palette.primary.main : getAppThemeTokens(theme).media.pageDot,
            transition: 'all 0.18s ease',
          })}
        />
      ))}
    </Box>
  );
}
