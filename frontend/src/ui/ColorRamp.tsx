import { Box, Stack, Typography } from '@mui/material';

import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface ColorRampProps {
  /** Low → high colours of the scale, from `tokens.map.*` or `tokens.chart.*`. */
  colors: string[];
  /** Captions under the ends: [low, high]. */
  scale: [ReactNode, ReactNode];
}

/** Legend of a colour scale (route heatmap density): one rounded step per colour and captions under its ends. */
export default function ColorRamp({ colors, scale }: ColorRampProps) {
  const tokens = useTokens();
  return (
    <Box>
      <Stack direction="row" spacing={0.75} aria-hidden sx={{ mb: 1 }}>
        {colors.map((color, index) => (
          // eslint-disable-next-line react/no-array-index-key -- colours may repeat; their order is the identity
          <Box key={index} sx={{ flex: 1, height: 10, borderRadius: `${tokens.radius.pill}px`, bgcolor: color }} />
        ))}
      </Stack>
      <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2 }}>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>{scale[0]}</Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>{scale[1]}</Typography>
      </Stack>
    </Box>
  );
}
