import BoltIcon from '@mui/icons-material/Bolt';
import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import { Box, Typography } from '@mui/material';

import { formatClock } from './format';
import { cockpitMessages } from './messages';

import type { SessionMetrics } from '../devices/liveMetrics';

/** Whole-session totals: time, virtual distance, work and training stress — one quiet column. */
export default function SessionStats({ elapsedMs, totalMs, session }: { elapsedMs: number; totalMs: number; session: SessionMetrics }) {
  const t = cockpitMessages.useT();
  const rows = [
    { id: 'time', icon: <TimerOutlinedIcon />, label: t('sessionStats.timeLabel'), value: formatClock(elapsedMs), unit: totalMs ? t('sessionStats.timeUnit', { total: formatClock(totalMs) }) : undefined },
    { id: 'distance', icon: <RouteOutlinedIcon />, label: t('sessionStats.distanceLabel'), value: session.distanceKm.toFixed(1), unit: 'km' },
    { id: 'work', icon: <BoltIcon />, label: t('sessionStats.workLabel'), value: Math.round(session.kilojoules), unit: 'kJ' },
    { id: 'tss', icon: <ShowChartIcon />, label: t('sessionStats.loadLabel'), value: session.tss != null ? Math.round(session.tss) : '—', unit: 'TSS' },
  ];
  return (
    <Box component="section" aria-label={t('sessionStats.ariaLabel')}>
      <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', columnGap: 1.25, rowGap: 1, alignItems: 'baseline' }}>
        {rows.map((row) => (
          <Box key={row.id} sx={{ display: 'contents' }}>
            <Box aria-hidden sx={{ color: 'text.secondary', display: 'flex', alignSelf: 'center', '& svg': { fontSize: 20 } }}>{row.icon}</Box>
            <Typography component="dt" variant="body2" noWrap sx={{ color: 'text.secondary' }}>{row.label}</Typography>
            <Typography component="dd" sx={{ m: 0, textAlign: 'right', fontWeight: 750, fontSize: '1.15rem', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
              {row.value}
              {row.unit ? <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.85rem', ml: 0.5 }}>{row.unit}</Box> : null}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
