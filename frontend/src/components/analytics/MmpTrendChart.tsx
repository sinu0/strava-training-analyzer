import ShowChartOutlinedIcon from '@mui/icons-material/ShowChartOutlined';
import { Box, ToggleButtonGroup, ToggleButton, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

import { mmpTrendChartMessages } from '@/components/analytics/messages';
import { useWeeklyMmp } from '@/hooks/usePowerAnalysis';
import { ChartFrame, useChartVisuals, useTokens } from '@/ui';

const STANDARD_DURATIONS = ['5s', '1min', '5min', '20min', '60min'];

interface MmpTrendChartProps {
  from: string;
  to: string;
}

const shouldRenderLegend = !import.meta.env.VITEST && import.meta.env.MODE !== 'test';

export default function MmpTrendChart({ from, to }: MmpTrendChartProps) {
  const chart = useChartVisuals();
  const tokens = useTokens();
  // Series palette, not zones: zone colours belong to power profiles only. 20 min (FTP proxy) gets the accent.
  const durationColors: Record<string, string> = {
    '5s': tokens.chart.load.CTL,
    '1min': tokens.chart.tertiary,
    '5min': tokens.chart.secondary,
    '20min': tokens.chart.primary,
    '60min': tokens.chart.tick,
  };
  const t = mmpTrendChartMessages.useT();
  const {
    data: weeklyMmp = [],
    isLoading,
    isError,
    error,
  } = useWeeklyMmp(from, to);
  const [selectedDurations, setSelectedDurations] = useState<string[]>(STANDARD_DURATIONS);

  const chartData = useMemo(() => {
    return weeklyMmp.map((w) => ({
      week: w.weekLabel,
      ...w.bestEfforts,
    }));
  }, [weeklyMmp]);

  const handleDurationToggle = (_: unknown, newDurations: string[]) => {
    if (newDurations.length > 0) setSelectedDurations(newDurations);
  };

  if (isError) {
    return (
      <ChartFrame title={t('title')} icon={<ShowChartOutlinedIcon />}>
        <Typography sx={{ color: 'text.secondary' }}>{t('loadError')}</Typography>
        {error instanceof Error ? <Typography variant="caption" sx={{ color: 'text.secondary' }}>{error.message}</Typography> : null}
      </ChartFrame>
    );
  }

  if (isLoading || chartData.length === 0) {
    return (
      <ChartFrame title={t('title')} icon={<ShowChartOutlinedIcon />}
        loading={isLoading} loadingMessage={t('loading')} empty emptyTitle={t('noData')} />
    );
  }

  return (
    <ChartFrame title={t('title')} icon={<ShowChartOutlinedIcon />}>
        <ToggleButtonGroup
          size="small"
          value={selectedDurations}
          onChange={handleDurationToggle}
          sx={{ flexWrap: 'wrap', mb: 2 }}
        >
          {STANDARD_DURATIONS.map((d) => (
            <ToggleButton key={d} value={d} sx={{ textTransform: 'none', px: 1.5 }}>
              {d}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>

        <Box sx={{ width: '100%', height: 300 }}>
          <ResponsiveContainer>
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <XAxis dataKey="week" {...chart.axis} />
              <YAxis {...chart.axis} unit=" W" />
              <Tooltip
                {...chart.tooltip}
              />
              {!!shouldRenderLegend && <Legend {...chart.legend} />}
              {selectedDurations.map((d) => (
                <Line
                  key={d}
                  type="monotone"
                  dataKey={d}
                  stroke={durationColors[d] ?? tokens.chart.tick}
                  strokeWidth={d === '20min' ? 2.5 : 1.75}
                  dot={false}
                  name={d}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </Box>
    </ChartFrame>
  );
}
