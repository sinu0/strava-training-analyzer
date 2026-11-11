import {
  Box,
  Typography,
  Stack,
  ToggleButtonGroup,
  ToggleButton,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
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
import { useChartVisuals, useTokens } from '@/ui';

const STANDARD_DURATIONS = ['5s', '1min', '5min', '20min', '60min'];

/** One accent, fading from the shortest to the longest effort (the lines never cross: shorter = higher power). */
const DURATION_OPACITY: Record<string, number> = { '5s': 1, '1min': 0.8, '5min': 0.62, '20min': 0.46, '60min': 0.32 };

interface MmpTrendChartProps {
  from: string;
  to: string;
}

const shouldRenderLegend = !import.meta.env.VITEST && import.meta.env.MODE !== 'test';

export default function MmpTrendChart({ from, to }: MmpTrendChartProps) {
  const chart = useChartVisuals();
  const tokens = useTokens();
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

  const renderState = (message: string, detail?: string) => (
    <Box>
      <Stack spacing={0.75}>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('title')}</Typography>
        <Typography sx={{
          color: "text.secondary"
        }}>{message}</Typography>
        {detail ? (
          <Typography
            sx={{
              color: "text.secondary",
              fontSize: '0.8rem'
            }}>
            {detail}
          </Typography>
        ) : null}
      </Stack>
    </Box>
  );

  if (isLoading) {
    return renderState(t('loading'));
  }

  if (isError) {
    const detail = error instanceof Error ? error.message : undefined;
    return renderState(t('loadError'), detail);
  }

  if (chartData.length === 0) {
    return renderState(t('noData'));
  }

  return (
    <Box>
      <Stack spacing={1}>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('title')}</Typography>
        <ToggleButtonGroup
          size="small"
          value={selectedDurations}
          onChange={handleDurationToggle}
          sx={{
            flexWrap: 'wrap',
            '& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover': {
              bgcolor: tokens.activeOverlay, color: 'text.primary', backgroundImage: 'none', boxShadow: 'none',
            },
          }}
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
                  stroke={alpha(tokens.chart.primary, DURATION_OPACITY[d] ?? 0.5)}
                  strokeWidth={2.5}
                  dot={false}
                  name={d}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </Stack>
    </Box>
  );
}
