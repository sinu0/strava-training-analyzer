import { Box } from '@mui/material';
import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { segmentComponentsMessages } from '@/features/segments/components/messages';
import { getLocale } from '@/i18n';
import type { SegmentEffort } from '@/types/segments';
import { useChartVisuals, useTokens } from '@/ui';


function clock(seconds: number) { return `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`; }

/** Own segment times over the calendar; faster is up (reversed axis). The caller supplies the frame and title. */
export default function SegmentProgressChart({ efforts, height = 230 }: { efforts: SegmentEffort[]; height?: number }) {
  const t = segmentComponentsMessages.useT();
  const tokens = useTokens();
  const visuals = useChartVisuals();
  const data = useMemo(() => [...efforts]
    .filter(effort => effort.elapsedTimeSec != null)
    .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime())
    .map(effort => ({
      date: effort.startedAt,
      elapsedTimeSec: effort.elapsedTimeSec,
      label: new Date(effort.startedAt).toLocaleDateString(getLocale()),
    })), [efforts]);

  if (data.length === 0) return null;
  return (
    <Box role="img" sx={{ height }} aria-label={t('progress.chartAriaLabel')}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid {...visuals.grid} />
          <XAxis {...visuals.axis} dataKey="date" minTickGap={28} tickFormatter={value => new Date(String(value)).toLocaleDateString(getLocale())} />
          <YAxis {...visuals.axis} width={44} reversed domain={['dataMin - 3', 'dataMax + 3']} tickFormatter={value => clock(Number(value))} />
          <Tooltip {...visuals.tooltip} labelFormatter={value => new Date(String(value)).toLocaleString(getLocale())} formatter={value => [clock(Number(value)), t('progress.time')]} />
          <Line type="monotone" dataKey="elapsedTimeSec" name={t('progress.time')} stroke={tokens.chart.primary} strokeWidth={2.5} dot={{ r: 3, fill: tokens.chart.primary }} activeDot={{ r: 6 }} />
        </LineChart>
      </ResponsiveContainer>
    </Box>
  );
}
