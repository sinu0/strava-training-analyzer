import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import { alpha, Box, Tooltip } from '@mui/material';

import { useTokens } from './tokens';

export interface RankTrophyProps {
  /** Personal podium place; any other rank renders nothing. */
  rank?: number | null;
  /** Spoken and tooltip name ("Złoty puchar — 1. wynik w dostępnych danych"). */
  label: string;
}

const PODIUM = { 1: 'gold', 2: 'silver', 3: 'bronze' } as const;

/** Gold / silver / bronze trophy for a personal top-3 effort (segments); silent for rank 4+. */
export default function RankTrophy({ rank, label }: RankTrophyProps) {
  const tokens = useTokens();
  if (rank !== 1 && rank !== 2 && rank !== 3) return null;
  const color = tokens.podium[PODIUM[rank]];
  return (
    <Tooltip title={label} arrow>
      <Box component="span" role="img" tabIndex={0} aria-label={label} sx={(theme) => ({
        width: 34, height: 34, display: 'inline-grid', placeItems: 'center', flex: '0 0 auto', color,
        bgcolor: alpha(color, theme.palette.mode === 'dark' ? 0.18 : 0.11), border: `1px solid ${alpha(color, 0.38)}`, borderRadius: '50%',
        '&:focus-visible': { outline: '3px solid', outlineColor: 'primary.main', outlineOffset: 2 },
      })}>
        <EmojiEventsRoundedIcon sx={{ fontSize: 22 }} />
      </Box>
    </Tooltip>
  );
}
