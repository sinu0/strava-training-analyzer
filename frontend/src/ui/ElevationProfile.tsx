import { Box, Typography } from '@mui/material';
import { useMemo } from 'react';
import { AreaChart, Area, ReferenceLine, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

import { formatNumber } from '@/utils/formatters';

import { useChartVisuals } from './ChartFrame';
import { useTokens } from './tokens';

export interface ElevationProfilePoint {
  /** Metres from the start. */
  distance: number;
  /** Metres above sea level. */
  elevation: number;
}

export interface ElevationProfileProps {
  points: ElevationProfilePoint[];
  /** Shown instead of the chart without points. */
  emptyLabel: string;
  /** Tooltip name of the elevation series. */
  elevationLabel: string;
  onHover?: (index: number | null) => void;
  /** Metres from the start of a "you are here" line (route ride on the trainer). */
  position?: number;
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${formatNumber(meters / 1000)} km`;
}

/** Elevation over distance as a soft area; `onHover` reports the index under the cursor. Fills its parent's height. */
export default function ElevationProfile({ points, emptyLabel, elevationLabel, onHover, position }: ElevationProfileProps) {
  const chart = useChartVisuals();
  const tokens = useTokens();
  const color = tokens.chart.primary;
  const data = useMemo(
    () =>
      points.map((p) => ({
        ...p,
        distKm: p.distance / 1000,
      })),
    [points]
  );

  if (points.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        {emptyLabel}
      </Typography>
    );
  }

  return (
    <Box sx={{ width: '100%', height: 180 }}>
      <ResponsiveContainer>
        <AreaChart
          data={data}
          margin={{ top: 5, right: 10, left: 0, bottom: 0 }}
          onMouseMove={(e) => {
            if (onHover && e?.activeTooltipIndex != null) {
              onHover(Number(e.activeTooltipIndex));
            }
          }}
          onMouseLeave={() => onHover?.(null)}
        >
          <defs>
            <linearGradient id="elevGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.6} />
              <stop offset="95%" stopColor={color} stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="distKm"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(v) => formatNumber(v)}
            {...chart.axis}
          />
          {/* from the lowest point, not from sea level: a 300 m high plateau would flatten every hill */}
          <YAxis {...chart.axis} unit=" m" domain={[(min: number) => Math.floor((min - 5) / 10) * 10, (max: number) => Math.ceil((max + 5) / 10) * 10]} />
          <Tooltip
            {...chart.tooltip}
            labelFormatter={(value) => formatDistance(Number(value ?? 0) * 1000)}
            formatter={(value, name) => {
              const numericValue = Number(value ?? 0);
              const seriesName = String(name ?? '');
              if (seriesName === 'elevation') return [`${Math.round(numericValue)} m`, elevationLabel];
              return [numericValue, seriesName];
            }}
          />
          <Area
            type="monotone"
            dataKey="elevation"
            stroke={color}
            fill="url(#elevGradient)"
            strokeWidth={2}
            isAnimationActive={position == null}
          />
          {position != null ? <ReferenceLine x={position / 1000} stroke={tokens.status.accent} strokeWidth={2.5} /> : null}
        </AreaChart>
      </ResponsiveContainer>
    </Box>
  );
}
