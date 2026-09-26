import { getLocale } from '@/i18n';
import type { Tone } from '@/ui';

import type { FormClass } from './types';

export function toFormClass(value?: string | null): FormClass {
  return value === 'GOOD' || value === 'NORMAL' || value === 'BAD' ? value : 'UNKNOWN';
}

export function formTone(value?: string | null): Tone {
  const formClass = toFormClass(value);
  if (formClass === 'GOOD') return 'success';
  if (formClass === 'BAD') return 'error';
  return formClass === 'NORMAL' ? 'info' : 'neutral';
}

/** Signed percentage, e.g. "+3,2%" (Polish) or "−1.5%"; "—" when unknown. */
export function formatSignedPct(value?: number | null, digits = 1): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const formatted = new Intl.NumberFormat(getLocale(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay: 'exceptZero',
  }).format(value);
  return `${formatted}%`;
}

/** Mean absolute error in log units shown as an approximate percentage, e.g. 0.043 -> "±4,4%". */
export function formatMae(value?: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const pct = (Math.exp(value) - 1) * 100;
  return `±${new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(pct)}%`;
}
