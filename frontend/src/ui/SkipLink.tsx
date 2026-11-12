import { Box } from '@mui/material';

import { useTokens } from './tokens';

/** Keyboard "skip to content" link: hidden above the viewport until focused. */
export default function SkipLink({ href, label }: { href: string; label: string }) {
  const tokens = useTokens();
  return (
    <Box component="a" href={href} sx={{
      position: 'fixed', left: 16, top: 12, zIndex: (theme) => theme.zIndex.tooltip + 1, px: 2, py: 1,
      borderRadius: `${tokens.radius.control}px`, bgcolor: tokens.action.primary, color: tokens.action.primaryContrast,
      fontWeight: tokens.type.weight.display, textDecoration: 'none', transform: 'translateY(-160%)',
      '&:focus': { transform: 'translateY(0)' },
    }}>
      {label}
    </Box>
  );
}
