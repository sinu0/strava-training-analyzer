import { Box } from '@mui/material';

import type { SyntheticEvent } from 'react';

export interface RoundImageProps {
  src: string;
  /** Empty for a decorative picture. */
  alt: string;
  /** Diameter in px. */
  size: number;
  /** Greyed out, e.g. a badge not earned yet. */
  muted?: boolean;
  onError?: (event: SyntheticEvent<HTMLImageElement>) => void;
}

/** Square illustration cut to a circle: the drawings have a dark background, which as a square looks foreign on a light panel. */
export default function RoundImage({ src, alt, size, muted = false, onError }: RoundImageProps) {
  return (
    <Box component="img" src={src} alt={alt} onError={onError}
      sx={{ width: size, height: size, borderRadius: '50%', filter: muted ? 'grayscale(100%)' : 'none', opacity: muted ? 0.45 : 1 }} />
  );
}
