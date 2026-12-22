import { Box, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Area, ComposedChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { getLocale } from '@/i18n';
import { formatDuration } from '@/utils/formatters';

import { useChartVisuals } from './ChartFrame';
import Panel from './Panel';
import { pauseIndices, strideIndices } from './streamSample';
import ToggleGroup from './ToggleGroup';
import { useTokens } from './tokens';

export interface StreamSeries {
  key: string;
  label: string;
  unit: string;
  icon?: ReactNode;
  values: Array<number | null>;
  /** Defaults by position: accent, critical, information, success, warning. */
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

const clock = (seconds: number) => formatDuration(seconds, 'compact');
const clockLong = (seconds: number) => formatDuration(seconds, 'clock');

/** Ride streams over time (sheet 2 "Wykres strumieniowy"): one series as a glowing area, interval bands, a value card on hover. */
export default function StreamChart({
  title, description, time, series, intervals = [], intervalLabel, toggleLabel, height = 190, maxPoints = 600,
  formatTime = clock, headingComponent = 'h2', defaultHoverIndex,
}: StreamChartProps) {
  const tokens = useTokens();
  const visuals = useChartVisuals();
  const fillId = useId();
  const [activeKey, setActiveKey] = useState(series[0]?.key);
  const colors = [tokens.chart.primary, tokens.tone.error.fill, tokens.tone.info.fill, tokens.tone.success.fill, tokens.tone.warning.fill];
  const colored = series.map((s, i) => ({ ...s, color: s.color ?? colors[i % colors.length] }));
  const active = colored.find((s) => s.key === activeKey) ?? colored[0];
  const data = useMemo(() => {
    const kept = strideIndices(time.length, maxPoints);
    // a stop is a gap, not a ramp: a null point before the first sample after it (gap > 10 s, or 3 × the usual step in thinned streams)
    const typical = [...time.slice(1).map((v, i) => v - (time[i] ?? v))].sort((a, b) => a - b)[Math.floor(time.length / 2)] ?? 0;
    const pauses = new Set(pauseIndices(time, Math.max(10, typical * 3)));
    const out: Array<Record<string, number | null>> = [];
    let last = -1;
    for (const i of kept) {
      if (last >= 0 && [...pauses].some((p) => p > last && p <= i)) {
        const gap: Record<string, number | null> = { t: (time[last] ?? last) + 1 };
        for (const s of series) gap[s.key] = null;
        out.push(gap);
      }
      const point: Record<string, number | null> = { t: time[i] ?? i };
      for (const s of series) point[s.key] = s.values[i] ?? null;
      out.push(point);
      last = i;
    }
    return out;
  }, [time, series, maxPoints]);
  const end = time[time.length - 1] ?? 0;
  const ticks = Array.from({ length: Math.floor(end / 900) + 1 }, (_, i) => i * 900);
  const peakOf = (from: number, to: number) => Math.max(0, ...(active?.values.filter((v, i) => v != null && (time[i] ?? i) >= from && (time[i] ?? i) <= to) as number[] ?? []));
  // a little air above the peak, eight steps of a round number (the sheet's 2.5 × the peak flattened real rides)
  const step = Math.max(5, Math.ceil((peakOf(0, end) * 1.1) / 8 / 5) * 5);
  const yTicks = Array.from({ length: 9 }, (_, i) => i * step);

  const toggles = (
    <ToggleGroup ariaLabel={toggleLabel} value={active?.key ?? ''} onChange={setActiveKey}
      items={colored.map((s) => ({ value: s.key, label: s.label, icon: s.icon }))} />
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
              tickFormatter={(v: number) => (v === 0 ? `0 ${active?.unit ?? ''}` : v.toLocaleString(getLocale()))} {...visuals.axis} />
            {intervals.map((iv) => (
              <ReferenceArea key={iv.start} x1={iv.start} x2={iv.end} y1={0} y2={peakOf(iv.start, iv.end)} fill={alpha(tokens.tone.info.fill, 0.26)} stroke={alpha(tokens.tone.info.fill, 0.5)} ifOverflow="hidden" />
            ))}
            {active ? (
              <Area dataKey={active.key} type="monotone" stroke={active.color} strokeWidth={1.5} fill={`url(#${fillId})`} isAnimationActive={false}
                dot={false} activeDot={{ r: 6, fill: tokens.media.ink, stroke: active.color, strokeWidth: 3 }} />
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
                        <Typography variant="caption" sx={{ fontWeight: tokens.type.weight.regular }}>{s.label}: {point[s.key] == null ? '–' : point[s.key]!.toLocaleString(getLocale(), { maximumFractionDigits: 1 })} {s.unit}</Typography>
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
