import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import { Box, Collapse, Divider, IconButton, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useMemo } from 'react';
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

import { activityMessages } from '@/features/history/activityMessages';
import { getLocale } from '@/i18n';
import { getAppThemeTokens } from '@/theme/theme';
import type { ActivityLap } from '@/types/activity';
import { LegendDot, Metric, SelectableCard, StatusPill } from '@/ui';
import { getChartVisuals } from '@/ui/chartVisuals';
import { formatDuration, formatDistance } from '@/utils/formatters';


interface LapCardProps {
  lap: ActivityLap;
  index: number;
  sportType: string;
  powerStream?: number[] | null;
  heartrateStream?: number[] | null;
  timeStream?: number[] | null;
  altitudeStream?: number[] | null;
  velocityStream?: number[] | null;
  /** The streams keep one sample in `streamStep` (lap indexes count full-rate samples). */
  streamStep?: number;
  /** The ride's own flag: lap power is only measured when the ride's power is. */
  deviceWatts?: boolean | null;
  isBestPower: boolean;
  isBestNP: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onHover?: (idx: number | null) => void;
  onSelect?: () => void;
}

const num = (value: number, digits: number) => value.toLocaleString(getLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });

function sliceStream(stream: number[] | null | undefined, start: number | null, end: number | null): number[] {
  if (!stream || start == null || end == null || start < 0 || end <= start || start >= stream.length) return [];
  return stream.slice(start, Math.min(end, stream.length));
}

interface LapChartPoint {
  t: number;
  power: number | null;
  hr: number | null;
  speed: number | null;
  alt: number | null;
}

export default function LapCard({
  lap,
  index,
  sportType: _sportType,
  powerStream,
  heartrateStream,
  timeStream,
  altitudeStream,
  velocityStream,
  streamStep = 1,
  deviceWatts,
  isBestPower,
  isBestNP,
  isExpanded,
  onToggleExpand,
  onHover,
  onSelect,
}: LapCardProps) {
  const theme = useTheme();
  const t = activityMessages.useT();
  const chart = getChartVisuals(theme);
  const colors = {
    power: theme.tokens?.chart.primary ?? theme.palette.primary.main,
    heartRate: theme.palette.error.main,
    speed: theme.tokens?.chart.secondary ?? theme.palette.secondary.main,
    elevation: theme.palette.success.main,
  };
  const intensityColors: Record<string, string> = getAppThemeTokens(theme).chart.intensity;
  const intensityColor = (lap.intensityClass ? intensityColors[lap.intensityClass] : undefined) ?? intensityColors.UNKNOWN ?? theme.palette.text.secondary;
  const intensityLabels: Record<string, string> = {
    VO2: t('lapCard.intensity.VO2'),
    THRESHOLD: t('lapCard.intensity.THRESHOLD'),
    ENDURANCE: t('lapCard.intensity.ENDURANCE'),
    RECOVERY: t('lapCard.intensity.RECOVERY'),
  };
  const intensityLabel = lap.intensityClass ? intensityLabels[lap.intensityClass] ?? '' : '';

  const mergedChartData = useMemo((): LapChartPoint[] => {
    if (!isExpanded) return [];
    const start = lap.startIndex == null ? null : Math.floor(lap.startIndex / streamStep);
    const end = lap.endIndex == null ? null : Math.ceil(lap.endIndex / streamStep);

    const pwr = sliceStream(powerStream, start, end);
    const hr = sliceStream(heartrateStream, start, end);
    const spd = sliceStream(velocityStream, start, end);
    const alt = sliceStream(altitudeStream, start, end);
    const time = sliceStream(timeStream, start, end);

    const len = Math.max(pwr.length, hr.length, spd.length, alt.length, time.length);
    const hasTime = time.length > 0;
    const t0: number = hasTime ? (time[0] ?? 0) : 0;

    const points: LapChartPoint[] = [];
    for (let i = 0; i < len; i++) {
      const tRaw = (hasTime && i < time.length) ? (time[i] ?? 0) : 0;
      const pVal = (i < pwr.length) ? pwr[i] : undefined;
      const hVal = (i < hr.length) ? hr[i] : undefined;
      const sVal = (i < spd.length) ? spd[i] : undefined;
      const aVal = (i < alt.length) ? alt[i] : undefined;
      points.push({
        t: hasTime ? (tRaw - t0) / 60 : i,
        power: pVal ?? null,
        hr: hVal ?? null,
        speed: sVal != null ? sVal * 3.6 : null,
        alt: aVal ?? null,
      });
    }
    return points;
  }, [isExpanded, lap.startIndex, lap.endIndex, streamStep, powerStream, heartrateStream, velocityStream, altitudeStream, timeStream]);

  const hasChartData = mergedChartData.length > 0;
  const hasPower = mergedChartData.some((p) => p.power != null);
  const hasHr = mergedChartData.some((p) => p.hr != null);
  const hasSpeed = mergedChartData.some((p) => p.speed != null);
  const hasAlt = mergedChartData.some((p) => p.alt != null);

  const isBest = isBestPower || isBestNP;

  const powerDropTone = lap.powerDropPct == null || lap.powerDropPct === 0 ? undefined : lap.powerDropPct > 0 ? 'error' : 'success';

  return (
    <SelectableCard
      stripe={intensityColor}
      record={isBest}
      onClick={onSelect}
      onMouseEnter={() => onHover?.(index)}
      onMouseLeave={() => onHover?.(null)}
    >
      <Box sx={{ minHeight: 72, px: 2, py: 1.5 }}>
        {/* Header row */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography color="text.secondary" variant="subtitle2" component="p">
              {/* "Lap 3" is Strava's automatic name: say it in the app's language */}
              {lap.name && !/^Lap \d+$/.test(lap.name) ? lap.name : t('lapCard.lapFallbackName', { index: index + 1 })}
            </Typography>
            {!!intensityLabel && <StatusPill size="sm" color={intensityColor} label={intensityLabel} />}
            {!!isBestPower && <StatusPill size="sm" tone="error" icon={<LocalFireDepartmentIcon />} label={t('lapCard.peakPower')} />}
            {!!isBestNP && <StatusPill size="sm" tone="warning" icon={<EmojiEventsIcon />} label="NP" />}
          </Box>
          <IconButton
            size="small"
            aria-label={t(isExpanded ? 'lapCard.collapse' : 'lapCard.expand')}
            aria-expanded={isExpanded}
            onClick={(e) => { e.stopPropagation(); onToggleExpand(); }}
          >
            {isExpanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
          </IconButton>
        </Box>

        {/* Primary metrics */}
        <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', alignItems: 'baseline' }}>
          <Metric variant="stat" label={t('lapCard.time')} value={formatDuration(lap.movingTimeSec, 'clock')} />
          <Metric variant="stat" label={deviceWatts === true ? t('lapCard.power') : t('lapCard.powerEstimated')} value={lap.avgPowerW != null ? `${lap.avgPowerW} W` : '-'} />
          <Metric variant="stat" label={t('lapCard.heartRate')} value={lap.avgHeartrate != null ? `${lap.avgHeartrate}` : '-'} />
        </Box>

        {/* Secondary metrics */}
        <Box sx={{ display: 'flex', gap: 2, mt: 1, flexWrap: 'wrap' }}>
          <Typography color="text.secondary" variant="caption">{formatDistance(lap.distanceM)}</Typography>
          {lap.avgCadence != null && <Typography color="text.secondary" variant="caption">{lap.avgCadence} rpm</Typography>}
          {lap.totalElevationGain != null && lap.totalElevationGain > 0 && (
            <Typography color="text.secondary" variant="caption">+{Math.round(lap.totalElevationGain)} m</Typography>
          )}
        </Box>
      </Box>

      {/* Expanded section */}
      <Collapse in={isExpanded} timeout={200}>
        <Divider />
        <Box sx={{ px: 2, pb: 2, pt: 0 }}>
          {/* Advanced metrics */}
          <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', mb: 2, mt: 1.5 }}>
            {lap.normalizedPowerW != null && <Metric variant="stat" label="NP" value={`${lap.normalizedPowerW} W`} />}
            {lap.variabilityIndex != null && <Metric variant="stat" label="VI" value={num(lap.variabilityIndex, 2)} />}
            {lap.powerDropPct != null && (
              <Metric variant="stat" tone={powerDropTone} label={t('lapCard.powerDrop')}
                value={`${lap.powerDropPct > 0 ? '-' : '+'}${num(Math.abs(lap.powerDropPct), 1)}%`} />
            )}
            {lap.avgSpeedMs != null && <Metric variant="stat" label={t('lapCard.speed')} value={`${num(lap.avgSpeedMs * 3.6, 1)} km/h`} />}
          </Box>

          {/* Strava-style combined lap chart */}
          {!!hasChartData && (
            <Box sx={{ mb: 0.5 }}>
              {/* Legend */}
              <Box sx={{ display: 'flex', gap: 2, mb: 1, flexWrap: 'wrap' }}>
                {!!hasPower && <LegendDot color={colors.power} label={t('lapCard.power')} />}
                {!!hasHr && <LegendDot color={colors.heartRate} label={t('lapCard.heartRate')} />}
                {!!hasSpeed && <LegendDot color={colors.speed} label={t('lapCard.speed')} />}
                {!!hasAlt && <LegendDot color={colors.elevation} label={t('lapCard.elevationGain')} />}
              </Box>

              <ResponsiveContainer width="100%" height={140}>
                <ComposedChart data={mergedChartData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                  <defs>
                    <linearGradient id={`altGrad-${index}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={colors.elevation} stopOpacity={0.26} />
                      <stop offset="100%" stopColor={colors.elevation} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="t" hide />
                  {/* Power Y axis (left) */}
                  {!!hasPower && (
                    <YAxis
                      yAxisId="power"
                      orientation="left"
                      hide
                      domain={['dataMin - 20', 'dataMax + 20']}
                    />
                  )}
                  {!!hasSpeed && <YAxis yAxisId="speed" orientation="left" hide domain={['dataMin - 2', 'dataMax + 2']} />}
                  {/* HR Y axis (right) */}
                  {!!hasHr && (
                    <YAxis
                      yAxisId="hr"
                      orientation="right"
                      hide
                      domain={['dataMin - 10', 'dataMax + 10']}
                    />
                  )}
                  {/* Altitude Y axis (hidden, for scaling) */}
                  {!!hasAlt && (
                    <YAxis
                      yAxisId="alt"
                      orientation="right"
                      hide
                      domain={['dataMin - 5', 'dataMax + 5']}
                    />
                  )}
                  <Tooltip
                    {...chart.tooltip}
                    formatter={(value, name) => {
                      const numericValue = Number(value ?? 0);
                      const seriesName = String(name ?? '');
                      switch (seriesName) {
                        case 'power': return [`${Math.round(numericValue)} W`, t('lapCard.power')];
                        case 'hr': return [`${Math.round(numericValue)} bpm`, t('lapCard.heartRate')];
                        case 'speed': return [`${num(numericValue, 1)} km/h`, t('lapCard.speed')];
                        case 'alt': return [`${Math.round(numericValue)} m`, t('lapCard.altitude')];
                        default: return [numericValue, seriesName];
                      }
                    }}
                    labelFormatter={(value) => `${num(Number(value ?? 0), 1)} min`}
                  />

                  {/* Elevation area (background layer) */}
                  {!!hasAlt && (
                    <Area
                      yAxisId="alt"
                      dataKey="alt"
                      fill={`url(#altGrad-${index})`}
                      stroke="none"
                      isAnimationActive={false}
                    />
                  )}

                  {/* Speed line */}
                  {!!hasSpeed && (
                    <Line
                      yAxisId="speed"
                      dataKey="speed"
                      stroke={colors.speed}
                      strokeWidth={1.2}
                      strokeOpacity={0.6}
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}

                  {/* HR line */}
                  {!!hasHr && (
                    <Line
                      yAxisId="hr"
                      dataKey="hr"
                      stroke={colors.heartRate}
                      strokeWidth={1.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}

                  {/* Power line (on top) */}
                  {!!hasPower && (
                    <Line
                      yAxisId="power"
                      dataKey="power"
                      stroke={colors.power}
                      strokeWidth={1.8}
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}

                  {/* Average power reference line */}
                  {!!hasPower && lap.avgPowerW != null && (
                    <ReferenceLine
                      yAxisId="power"
                      y={lap.avgPowerW}
                      stroke={colors.power}
                      strokeDasharray="4 2"
                      strokeOpacity={0.3}
                      strokeWidth={1}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </Box>
          )}
        </Box>
      </Collapse>
    </SelectableCard>
  );
}
