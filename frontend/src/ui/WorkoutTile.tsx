import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, ButtonBase, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

import PowerProfileThumb, { type PowerProfileSegment } from './PowerProfileThumb';
import { useTokens } from './tokens';

import type { ReactNode } from 'react';

export interface WorkoutTileProps {
  title: string;
  /** "75 min • 80 TSS". */
  meta: ReactNode;
  segments: PowerProfileSegment[];
  /** Opens the workout; the whole tile is the link. */
  to?: string;
}

/** A planned workout (sheet 2 "Kafelek treningu"): italic name, duration/load, the zone-coloured profile. */
export default function WorkoutTile({ title, meta, segments, to }: WorkoutTileProps) {
  const tokens = useTokens();
  const body = (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
        <Typography variant="h3" component="p" sx={{ ...tokens.type.display, fontSize: '1.375rem' }}>{title}</Typography>
        {to ? <ChevronRightIcon aria-hidden sx={{ fontSize: tokens.icon.lg }} /> : null}
      </Stack>
      <Typography variant="body2" sx={{ mt: 0.5, alignSelf: 'flex-start' }}>{meta}</Typography>
      <Box sx={{ width: '100%', mt: 2 }}><PowerProfileThumb segments={segments} height={36} ariaLabel={title} /></Box>
    </>
  );
  const sx = {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', width: '100%', textAlign: 'left', color: 'text.primary',
    px: 2, pt: 1.5, pb: 1.75, background: tokens.panel.inset, border: `1px solid ${tokens.panel.insetBorder}`, borderRadius: `${tokens.radius.panel}px`,
  } as const;
  return to
    ? <ButtonBase component={RouterLink} to={to} sx={{ ...sx, transition: tokens.transition, '&:hover': { borderColor: tokens.surfaceStrongBorder }, '&.Mui-focusVisible': { boxShadow: tokens.focusRing } }}>{body}</ButtonBase>
    : <Box sx={sx}>{body}</Box>;
}
