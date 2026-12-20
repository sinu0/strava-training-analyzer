import { localized } from '@/i18n';
import type { WorkoutCategory } from '@/types/training';

export function getZoneForPower(pctFtp: number): string {
  if (pctFtp < 56) return 'Z1';
  if (pctFtp < 76) return 'Z2';
  if (pctFtp < 91) return 'Z3';
  if (pctFtp < 106) return 'Z4';
  if (pctFtp < 121) return 'Z5';
  if (pctFtp < 151) return 'Z6';
  return 'Z7';
}

export const CATEGORY_LABELS: Record<WorkoutCategory, string> = localized<Record<WorkoutCategory, string>>({
  pl: {
    RECOVERY: 'Regeneracja',
    ENDURANCE: 'Wytrzymałość',
    TEMPO: 'Tempo',
    SWEET_SPOT: 'Sweet Spot',
    THRESHOLD: 'Próg',
    VO2MAX: 'VO2max',
    ANAEROBIC: 'Anaerobowy',
    SPRINT: 'Sprint',
  },
  en: {
    RECOVERY: 'Recovery',
    ENDURANCE: 'Endurance',
    TEMPO: 'Tempo',
    SWEET_SPOT: 'Sweet Spot',
    THRESHOLD: 'Threshold',
    VO2MAX: 'VO2max',
    ANAEROBIC: 'Anaerobic',
    SPRINT: 'Sprint',
  },
});
