import { localized } from '@/i18n';
import { LOAD_COLORS, STATUS_COLORS } from '@/utils/colors';

export const LOAD_STATUS_COLORS = {
  INSUFFICIENT: LOAD_COLORS.INSUFFICIENT,
  UNDER: LOAD_COLORS.UNDER,
  OPTIMAL: LOAD_COLORS.OPTIMAL,
  OVER: LOAD_COLORS.OVER,
  DANGER: LOAD_COLORS.DANGER,
  NO_DATA: LOAD_COLORS.NO_DATA,
  FUTURE: LOAD_COLORS.FUTURE,
} as const;

export const LOAD_STATUS_LABELS = localized({
  pl: {
    OPTIMAL: 'Optymalne',
    UNDER: 'Niskie',
    OVER: 'Przekroczone',
    DANGER: 'Ryzyko',
    INSUFFICIENT: 'Za mało',
    NO_DATA: 'Brak CTL',
  },
  en: {
    OPTIMAL: 'Optimal',
    UNDER: 'Low',
    OVER: 'Exceeded',
    DANGER: 'Risk',
    INSUFFICIENT: 'Too little',
    NO_DATA: 'No CTL',
  },
});

export const WEIGHT_TREND_COLORS = {
  down: STATUS_COLORS.success,
  up: STATUS_COLORS.error,
  flat: STATUS_COLORS.warning,
} as const;

export const CONFIDENCE_COLORS = {
  wysoki: STATUS_COLORS.success,
  średni: STATUS_COLORS.warning,
  niski: STATUS_COLORS.error,
} as const;

export function getConfidenceColor(confidence: string | null | undefined): string {
  return CONFIDENCE_COLORS[confidence as keyof typeof CONFIDENCE_COLORS] ?? STATUS_COLORS.error;
}
