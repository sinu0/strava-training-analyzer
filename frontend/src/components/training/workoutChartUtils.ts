import { localized } from '@/i18n';
import type { PowerProfileSegment, PowerZone } from '@/ui';

import { getZoneForPower } from '../../types/training';

import type { WorkoutStep } from '../../types/training';

export interface ChartSegment {
  startSec: number;
  endSec: number;
  powerLow: number;
  powerHigh: number;
  type: string;
}

export function stepsToSegments(steps: WorkoutStep[]): ChartSegment[] {
  const segments: ChartSegment[] = [];
  let currentTime = 0;

  for (const step of steps) {
    if (step.type === 'interval' && step.repeat) {
      for (let r = 0; r < step.repeat; r++) {
        segments.push({
          startSec: currentTime,
          endSec: currentTime + (step.onDurationSec ?? 0),
          powerLow: step.onPowerPctFtpLow ?? 0,
          powerHigh: step.onPowerPctFtpHigh ?? 0,
          type: 'work',
        });
        currentTime += step.onDurationSec ?? 0;
        segments.push({
          startSec: currentTime,
          endSec: currentTime + (step.offDurationSec ?? 0),
          powerLow: step.offPowerPctFtpLow ?? 0,
          powerHigh: step.offPowerPctFtpHigh ?? 0,
          type: 'rest',
        });
        currentTime += step.offDurationSec ?? 0;
      }
    } else {
      segments.push({
        startSec: currentTime,
        endSec: currentTime + (step.durationSec ?? 0),
        powerLow: step.powerPctFtpLow ?? 0,
        powerHigh: step.powerPctFtpHigh ?? 0,
        type: step.type,
      });
      currentTime += step.durationSec ?? 0;
    }
  }

  return segments;
}

/** Workout steps → `PowerProfileThumb` segments: level = mean of the target range (% FTP), coloured by its zone; zero-length steps dropped. */
export function toProfileSegments(steps: WorkoutStep[]): PowerProfileSegment[] {
  return stepsToSegments(steps)
    .filter(segment => segment.endSec > segment.startSec)
    .map(segment => {
      const level = (segment.powerLow + segment.powerHigh) / 2;
      return { durationSec: segment.endSec - segment.startSec, level, zone: getZoneForPower(level) as PowerZone };
    });
}

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const TYPE_LABELS: Record<string, string> = localized<Record<string, string>>({
  pl: {
    warmup: 'Rozgrzewka',
    cooldown: 'Schładzanie',
    steady: 'Stały',
    work: 'Praca',
    rest: 'Odpoczynek',
  },
  en: {
    warmup: 'Warm-up',
    cooldown: 'Cool-down',
    steady: 'Steady',
    work: 'Work',
    rest: 'Rest',
  },
});

export function getTypeLabel(type: string): string {
  return TYPE_LABELS[type] || type;
}
