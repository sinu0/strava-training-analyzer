import type { ActivitySensorQuality, CalibrationPoint, SensorPeriod } from '@/features/sensors/types';
import { sensorQueryKeys } from '@/features/sensors/useSensors';

/** Demo data for sensor trust (features/sensors). */
export const sensorPeriods: SensorPeriod[] = [
  {
    id: 'p-proposed', sensor: 'POWER', from: '2026-10-21', trust: 'SUSPECT', status: 'PROPOSED', source: 'DETECTED',
    note: 'Stosunek kalibracji na podjazdach 1,11 w 5 z ostatnich 6 jazd',
  },
  { id: 'p-1', sensor: 'POWER', from: '2026-03-02', to: '2026-03-28', trust: 'UNTRUSTED', status: 'ACTIVE', source: 'MANUAL', strict: true, note: 'Słabnąca bateria lewej korby' },
  { id: 'p-2', sensor: 'HR', from: '2026-06-10', to: '2026-06-24', trust: 'SUSPECT', status: 'ACTIVE', source: 'MANUAL', note: 'Tętno z nadgarstka po zgubieniu paska' },
  { id: 'p-3', sensor: 'POWER', from: '2025-11-01', to: '2025-11-15', trust: 'SUSPECT', status: 'REJECTED', source: 'DETECTED' },
];

function day(offset: number): string {
  const date = new Date('2026-04-01T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

// One climb check per ~5 days; last weeks drift above the ±8 % band.
export const calibrationPoints: CalibrationPoint[] = Array.from({ length: 44 }, (_, index) => {
  const ratio = Math.round((index > 38 ? 1.1 + (index % 2) * 0.02 : 0.98 + Math.sin(index) * 0.04) * 100) / 100;
  return {
    activityId: `demo-ride-${index}`,
    date: day(index * 5),
    ratio,
    systemMassKg: 84.5 - index * 0.03,
    windows: 3 + (index % 4),
    verdict: Math.abs(ratio - 1) > 0.08 ? 'OUT_OF_BAND' : 'IN_BAND',
  };
});

export const activitySensorQuality: ActivitySensorQuality = {
  activityId: 'demo-ride-1',
  calibration: { activityId: 'demo-ride-1', date: '2026-11-10', ratio: 1.03, verdict: 'IN_BAND', systemMassKg: 83.2, windows: 4 },
  power: { trust: 'TRUSTED', streamVerdict: 'OK', flaggedShare: 0 },
  heartRate: { trust: 'SUSPECT', streamVerdict: 'UNTRUSTED', flaggedShare: 0.042, override: 'TRUSTED' },
};

/** Query seeds for every sensor hook (keys from features/sensors/useSensors.ts). */
export const sensorQueries = (activityId = 'demo-ride-1'): Array<[readonly unknown[], unknown]> => [
  [sensorQueryKeys.periods, sensorPeriods],
  [sensorQueryKeys.calibration, calibrationPoints],
  [sensorQueryKeys.activity(activityId), activitySensorQuality],
];
