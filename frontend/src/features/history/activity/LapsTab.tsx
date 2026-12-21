import {
  Box,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useState, useMemo, useCallback } from 'react';

import { activityMessages } from '@/features/history/activityMessages';
import { getLocale } from '@/i18n';
import type { ActivityLap } from '@/types/activity';
import { Panel } from '@/ui';
import { formatDuration, formatDistance, formatPower } from '@/utils/formatters';

import LapCard from './LapCard';

export interface BrushRange {
  startIndex: number;
  endIndex: number;
}

interface LapsTabProps {
  laps: ActivityLap[];
  sportType: string;
  altitudeStream?: number[] | null;
  powerStream?: number[] | null;
  heartrateStream?: number[] | null;
  velocityStream?: number[] | null;
  timeStream?: number[] | null;
  /** The streams keep one sample in `streamStep`; lap indexes count full-rate samples. */
  streamStep?: number;
  /** The ride's flag; laps carry none. Only a true value makes lap power measured. */
  deviceWatts?: boolean | null;
  onHoverIndex?: (idx: number | null) => void;
  onSelectRange?: (range: BrushRange | null) => void;
}

export default function LapsTab({
  laps,
  sportType,
  altitudeStream,
  powerStream,
  heartrateStream,
  velocityStream,
  timeStream,
  streamStep = 1,
  deviceWatts,
  onHoverIndex,
  onSelectRange,
}: LapsTabProps) {
  const t = activityMessages.useT();
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [compareLaps, setCompareLaps] = useState<number[]>([]);

  const bestPowerIdx = useMemo(() => {
    let best = 0;
    let bestVal = 0;
    laps.forEach((lap, i) => {
      if ((lap.avgPowerW ?? 0) > bestVal) {
        bestVal = lap.avgPowerW ?? 0;
        best = i;
      }
    });
    return bestVal > 0 && deviceWatts === true ? best : -1;
  }, [laps, deviceWatts]);

  const bestNPIdx = useMemo(() => {
    let best = 0;
    let bestVal = 0;
    laps.forEach((lap, i) => {
      if ((lap.normalizedPowerW ?? 0) > bestVal) {
        bestVal = lap.normalizedPowerW ?? 0;
        best = i;
      }
    });
    return bestVal > 0 ? best : -1;
  }, [laps]);

  const resolvedLaps = useMemo((): ActivityLap[] => {
    const needsFallback = laps.some((l) => l.startIndex == null || l.endIndex == null);
    if (!needsFallback) return laps;

    const time = timeStream;
    if (!time || time.length < 2) return laps;

    let cumulativeSec = 0;
    return laps.map((lap) => {
      if (lap.startIndex != null && lap.endIndex != null && lap.endIndex > lap.startIndex) {
        cumulativeSec += lap.movingTimeSec;
        return lap;
      }

      const startSec = cumulativeSec;
      const endSec = startSec + lap.movingTimeSec;
      cumulativeSec = endSec;

      const t0 = time[0] ?? 0;
      let startIdx = 0;
      let endIdx = time.length - 1;

      for (let j = 0; j < time.length; j++) {
        if ((time[j] ?? 0) - t0 >= startSec) { startIdx = j; break; }
      }
      for (let j = startIdx; j < time.length; j++) {
        if ((time[j] ?? 0) - t0 >= endSec) { endIdx = j; break; }
      }

      // found in the thinned stream: back to full-rate sample indexes, like Strava's
      return endIdx > startIdx ? { ...lap, startIndex: startIdx * streamStep, endIndex: endIdx * streamStep } : lap;
    });
  }, [laps, timeStream, streamStep]);

  const handleToggleExpand = useCallback((idx: number) => {
    setExpandedIndex((prev) => (prev === idx ? null : idx));
  }, []);

  const handleSelect = useCallback(
    (startIdx: number, endIdx: number) => {
      if (startIdx >= 0 && endIdx > startIdx) {
        onSelectRange?.({ startIndex: startIdx, endIndex: endIdx });
      }
    },
    [onSelectRange],
  );

  const handleCompareToggle = useCallback(
    (idx: number) => {
      if (compareMode) {
        setCompareLaps((prev) => {
          const filtered = prev.filter((i) => i !== idx);
          if (prev.includes(idx)) return filtered;
          if (filtered.length >= 2) {
            const second = filtered[1];
            if (second != null) return [second, idx];
          }
          return [...filtered, idx];
        });
      }
    },
    [compareMode],
  );

  if (!laps.length) {
    return (
      <Box sx={{ textAlign: 'center', py: 6 }}>
        <Typography color="text.secondary">{t('lapsTab.noLaps')}</Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* Controls */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography color="text.secondary" variant="body2">
          {t('lapsTab.lapsCount', { count: resolvedLaps.length })}
        </Typography>
        <ToggleButtonGroup
          size="small"
          value={compareMode ? 'compare' : 'view'}
          exclusive
          onChange={(_, val) => {
            if (val) {
              setCompareMode(val === 'compare');
              setCompareLaps([]);
            }
          }}
        >
          <ToggleButton value="view">{t('lapsTab.viewMode')}</ToggleButton>
          <ToggleButton value="compare">{t('lapsTab.compareMode')}</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {/* Comparison mode header */}
      {!!compareMode && compareLaps.length > 0 && (
        <Panel variant="inset" sx={{ mb: 2 }}>
          <Typography color="text.secondary" variant="caption" sx={{ mb: 1, display: 'block' }}>
            {t('lapsTab.comparisonTitle')} {compareLaps.map((i) => `#${i + 1}`).join(' vs ')}
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 2 }}>
            {compareLaps.map((idx) => {
              const lap = resolvedLaps[idx];
              if (!lap) return null;
              return (
                <Panel key={idx} sx={{ p: 1.5 }}>
                  <Typography color="text.secondary" variant="caption" sx={{ mb: 0.5, display: 'block' }}>
                    {t('lapsTab.lapShort', { index: idx + 1 })}
                  </Typography>
                  <Typography variant="subtitle1" component="p">
                    {formatDuration(lap.movingTimeSec, 'clock')}
                  </Typography>
                  <Typography color="text.secondary" variant="caption" sx={{ display: 'block' }}>
                    {lap.avgPowerW != null ? `${deviceWatts === true ? '' : `${t('lapCard.powerEstimated')} `}${formatPower(lap.avgPowerW)}` : '—'}
                    {lap.normalizedPowerW != null && ` · NP ${lap.normalizedPowerW} W`}
                  </Typography>
                  <Typography color="text.secondary" variant="caption" sx={{ display: 'block' }}>
                    {formatDistance(lap.distanceM)}
                    {lap.powerDropPct != null && ` · ${lap.powerDropPct > 0 ? '-' : '+'}${Math.abs(lap.powerDropPct).toLocaleString(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`}
                  </Typography>
                </Panel>
              );
            })}
          </Box>
        </Panel>
      )}

      {/* Lap cards */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {resolvedLaps.map((lap, idx) => (
          <LapCard
            key={lap.lapIndex}
            lap={lap}
            index={idx}
            sportType={sportType}
            powerStream={powerStream}
            heartrateStream={heartrateStream}
            velocityStream={velocityStream}
            altitudeStream={altitudeStream}
            timeStream={timeStream}
            streamStep={streamStep}
            deviceWatts={deviceWatts}
            isBestPower={idx === bestPowerIdx}
            isBestNP={idx === bestNPIdx}
            isExpanded={expandedIndex === idx}
            onToggleExpand={() => handleToggleExpand(idx)}
            onHover={compareMode ? undefined : onHoverIndex}
            onSelect={() => {
              if (compareMode) {
                handleCompareToggle(idx);
              } else if (lap.startIndex != null && lap.endIndex != null && lap.endIndex > lap.startIndex) {
                handleSelect(lap.startIndex, lap.endIndex);
              }
            }}
          />
        ))}
      </Box>
    </Box>
  );
}
