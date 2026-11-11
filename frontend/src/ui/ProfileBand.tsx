import { Box } from '@mui/material';
import { useId } from 'react';

import { smoothPath, sparkPoints } from './sparkPath';
import { useTokens } from './tokens';

export interface ProfileBandProps {
  values: number[];
  height?: number;
  /** Highlighted point (e.g. today). No marker when omitted. */
  markerIndex?: number;
  /** Describe the trend; without it the band is decorative and hidden from assistive tech. */
  ariaLabel?: string;
}

const WIDTH = 300;

/** Elevation-profile style trend band: a glowing line over a fading fill. */
export default function ProfileBand({ values, height = 72, markerIndex, ariaLabel }: ProfileBandProps) {
  const tokens = useTokens();
  const fillId = useId();
  const stroke = tokens.chart.primary;
  const flat = values.length < 2;
  const points = flat ? [] : sparkPoints(values, WIDTH, height);
  const line = flat ? `M0,${height / 2} L${WIDTH},${height / 2}` : smoothPath(points);
  const marker = markerIndex == null ? undefined : points[markerIndex];
  const a11y = ariaLabel ? { role: 'img', 'aria-label': ariaLabel } : { 'aria-hidden': true };

  return (
    <Box {...a11y} sx={{ position: 'relative', width: '100%', height }}>
      <svg viewBox={`0 0 ${WIDTH} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={0.32} />
            <stop offset="100%" stopColor={stroke} stopOpacity={0} />
          </linearGradient>
        </defs>
        {flat ? null : <path d={`${line} L${WIDTH},${height} L0,${height} Z`} fill={`url(#${fillId})`} />}
        <path d={line} fill="none" stroke={stroke} strokeWidth={flat ? 1 : 2.5} strokeOpacity={flat ? 0.5 : 1}
          strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {marker ? (
        // HTML, not SVG: the stretched viewBox would flatten a circle into an ellipse
        <Box aria-hidden="true" sx={{ position: 'absolute', left: `${(marker.x / WIDTH) * 100}%`, top: marker.y, bottom: 0, transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Box sx={{ width: 12, height: 12, mt: '-6px', borderRadius: '50%', bgcolor: tokens.onAccent, boxShadow: `0 0 0 3px ${stroke}, 0 0 14px ${stroke}` }} />
          <Box sx={{ flex: 1, width: '1px', bgcolor: stroke, opacity: 0.6 }} />
        </Box>
      ) : null}
    </Box>
  );
}
