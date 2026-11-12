import { Box, ButtonBase, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Area, ComposedChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useChartVisuals } from './ChartFrame';
import Panel from './Panel';
import { strideIndices } from './streamSample';
import { useTokens } from './tokens';

export interface StreamSeries {
  key: string;
  label: string;
  unit: string;
  icon?: ReactNode;
  values: Array<number | null>;
  /** Defaults by position: accent, critical, information. */
  color?: string;
}

export interface StreamInterval {
  /** Seconds from the start. */
  start: number;
  end: number;
}

export interface StreamChartProps {
  title: string;
  description?: string;
  /** Seconds from the start, one per sample. */
  time: number[];
  /** The first is shown first; the toggles switch the drawn series. */
  series: StreamSeries[];
  intervals?: StreamInterval[];
  /** Legend for the interval bands ("Interwał (Tempo, 2 × 20 min)"). */
  intervalLabel?: string;
  /** Names the series toggle group. */
  toggleLabel: string;
  height?: number;
  maxPoints?: number;
  formatTime?: (seconds: number) => string;
  headingComponent?: 'h2' | 'h3';
  /** Shows the value card at this sample on first render (linked views, previews). */
  defaultHoverIndex?: number;
}

const clock = (seconds: number) => `${Math.floor(seconds / 3600)}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}`;
const clockLong = (seconds: number) => `${clock(seconds)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Ride streams over time (sheet 2 "Wykres strumieniowy"): one series as a glowing area, interval bands, a value card on hover. */
export default function StreamChart({
  title, description, time, series, intervals = [], intervalLabel, toggleLabel, height = 190, maxPoints = 600,
  formatTime = clock, headingComponent = 'h2', defaultHoverIndex,
}: StreamChartProps) {
  const tokens = useTokens();
  const visuals = useChartVisuals();
  const fillId = useId();
  const [activeKey, setActiveKey] = useState(series[0]?.key);
  const colors = [tokens.chart.primary, tokens.tone.error.fill, tokens.tone.info.fill];
  const colored = series.map((s, i) => ({ ...s, color: s.color ?? colors[i % colors.length] }));
  const active = colored.find((s) => s.key === activeKey) ?? colored[0];
  const data = useMemo(() => strideIndices(time.length, maxPoints).map((i) => {
    const point: Record<string, number | null> = { t: time[i] ?? i };
    for (const s of series) point[s.key] = s.values[i] ?? null;
    return point;
  }), [time, series, maxPoints]);
  const end = time[time.length - 1] ?? 0;
  const ticks = Array.from({ length: Math.floor(end / 900) + 1 }, (_, i) => i * 900);
  const peakOf = (from: number, to: number) => Math.max(0, ...(active?.values.filter((v, i) => v != null && (time[i] ?? i) >= from && (time[i] ?? i) <= to) as number[] ?? []));
  // the sheet leaves the upper half free for the value card: top = 2.5 × the peak, eight steps of a round number
  const step = Math.max(5, Math.ceil((peakOf(0, end) * 2.5) / 8 / 5) * 5);
  const yTicks = Array.from({ length: 9 }, (_, i) => i * step);

  const toggles = (
    <Stack direction="row" spacing={1} role="group" aria-label={toggleLabel}>
      {colored.map((s) => {
        const on = s.key === active?.key;
        return (
          <ButtonBase key={s.key} aria-pressed={on} onClick={() => setActiveKey(s.key)} sx={{
            gap: 0.75, height: 32, px: 1.5, borderRadius: `${tokens.radius.pill}px`, fontSize: '0.8125rem', fontWeight: tokens.type.weight.medium,
            border: '1px solid', borderColor: on ? tokens.action.primary : tokens.surfaceStrongBorder,
            bgcolor: on ? alpha(tokens.action.primary, 0.14) : tokens.surfaceSubtle, color: on ? tokens.action.primaryInk : 'text.primary',
            '& svg': { fontSize: tokens.icon.sm }, '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
          }}>
            {s.icon}{s.label}
          </ButtonBase>
        );
      })}
    </Stack>
  );

  return (
    <Panel title={title} description={description} action={toggles} headingComponent={headingComponent}>
      <Box role="img" aria-label={`${title}: ${active?.label}`} sx={{ height, mx: -1 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={active?.color} stopOpacity={0.6} />
                <stop offset="100%" stopColor={active?.color} stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <XAxis dataKey="t" type="number" domain={[0, end]} ticks={ticks} tickFormatter={formatTime} {...visuals.axis} />
            <YAxis width={48} ticks={yTicks} domain={[0, step * 8]} interval={0}
              tickFormatter={(v: number) => `${v} ${active?.unit ?? ''}`} {...visuals.axis} />
            {intervals.map((iv) => (
              <ReferenceArea key={iv.start} x1={iv.start} x2={iv.end} y1={0} y2={peakOf(iv.start, iv.end)} fill={alpha(tokens.tone.info.fill, 0.26)} stroke={alpha(tokens.tone.info.fill, 0.5)} ifOverflow="hidden" />
            ))}
            {active ? (
              <Area dataKey={active.key} type="monotone" stroke={active.color} strokeWidth={1.5} fill={`url(#${fillId})`} isAnimationActive={false}
                connectNulls dot={false} activeDot={{ r: 6, fill: tokens.media.ink, stroke: active.color, strokeWidth: 3 }} />
            ) : null}
            <Tooltip
              defaultIndex={defaultHoverIndex}
              cursor={{ stroke: tokens.media.ink, strokeDasharray: '4 4' }}
              content={({ active: shown, payload }) => {
                const point = shown ? payload?.[0]?.payload as Record<string, number | null> | undefined : undefined;
                if (!point) return null;
                return (
                  <Box sx={{ px: 1.25, py: 1, background: tokens.panel.inset, border: `1px solid ${tokens.panel.insetBorder}`, borderRadius: '10px' }}>
                    <Typography variant="body2" sx={{ fontWeight: tokens.type.weight.label }}>{clockLong(point.t ?? 0)}</Typography>
                    {colored.map((s) => (
                      <Stack key={s.key} direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: s.color }} />
                        <Typography variant="caption" sx={{ fontWeight: tokens.type.weight.regular }}>{s.label}: {point[s.key] ?? '–'} {s.unit}</Typography>
                      </Stack>
                    ))}
                  </Box>
                );
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </Box>
      {intervalLabel && intervals.length ? (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 1, ml: 5 }}>
          <Box aria-hidden sx={{ width: 26, height: 12, borderRadius: '3px', bgcolor: alpha(tokens.tone.info.fill, 0.4), border: `1px solid ${alpha(tokens.tone.info.fill, 0.7)}` }} />
          <Typography variant="caption" sx={{ fontWeight: tokens.type.weight.regular }}>{intervalLabel}</Typography>
        </Stack>
      ) : null}
    </Panel>
  );
}
