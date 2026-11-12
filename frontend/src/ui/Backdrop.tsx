import { Box } from '@mui/material';

import { useTokens } from './tokens';

export interface BackdropProps {
  /** Image URL (an illustration from public/illustrations). */
  src: string;
  /** Where the picture's subject sits; the rest fades into the canvas. */
  focus?: 'left' | 'center';
}

/**
 * Scenic illustration behind a screen's lead area (Today mockup): darkened, warm, fading into the canvas at the
 * right and bottom so text and panels on top stay readable. Decorative; fills its positioned parent.
 */
export default function Backdrop({ src, focus = 'left' }: BackdropProps) {
  const tokens = useTokens();
  const fade = `linear-gradient(90deg, transparent 0%, transparent 32%, ${tokens.canvas} 68%), linear-gradient(0deg, ${tokens.canvas} 0%, transparent 28%), linear-gradient(180deg, ${tokens.canvas} 0%, transparent 22%)`;
  return (
    <Box aria-hidden sx={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0 }}>
      <Box sx={{
        position: 'absolute', inset: 0, backgroundImage: `url(${src})`, backgroundSize: 'cover',
        backgroundPosition: focus === 'left' ? 'left 70%' : 'center 70%', filter: 'brightness(0.42) saturate(0.85) sepia(0.25)',
      }} />
      <Box sx={{ position: 'absolute', inset: 0, background: `${fade}, ${tokens.heroScrim}` }} />
    </Box>
  );
}
