import { STATUS_COLORS } from '@/utils/colors';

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
