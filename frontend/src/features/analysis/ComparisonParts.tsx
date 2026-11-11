import { getLocale } from '@/i18n';
import type { PmcData, PowerCurve } from '@/types/analytics';
import { EmptyValue, StatusPill } from '@/ui';

import { analysisPageMessages } from './messages';


function day(value: string, withYear: boolean) {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString(getLocale(), {
    timeZone: 'UTC', day: '2-digit', month: '2-digit', ...(withYear ? { year: 'numeric' } : {}),
  });
}

/** "28.05–19.08.2026": the year only once when both ends share it. */
export function formatRange(from: string, to: string) {
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${day(from, !sameYear)}–${day(to, true)}`;
}

export function signed(value: number, unit = '', digits = 0) {
  return `${new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits, signDisplay: 'exceptZero' }).format(value)}${unit}`;
}

/** Relative change B vs A as a quiet pill; no baseline → calm dash. */
export function ChangePill({ current, previous, noBaseLabel }: { current: number; previous: number; noBaseLabel: string }) {
  if (previous === 0) return <EmptyValue label={noBaseLabel} showLabel />;
  const change = (current - previous) / previous;
  const label = new Intl.NumberFormat(getLocale(), { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(change);
  return <StatusPill size="sm" variant="outline" tone={change > 0 ? 'success' : 'neutral'} label={label} />;
}

/** Durations compared in "power — key durations", with their display labels. */
export const KEY_DURATIONS: Array<{ seconds: number; label: string }> = [
  { seconds: 5, label: '5 s' },
  { seconds: 60, label: '1 min' },
  { seconds: 300, label: '5 min' },
  { seconds: 1200, label: '20 min' },
  { seconds: 3600, label: '60 min' },
];

export interface PowerRow { seconds: number; label: string; a: number | null; b: number | null }

export function powerRows(a: PowerCurve | undefined, b: PowerCurve | undefined): PowerRow[] {
  const value = (curve: PowerCurve | undefined, seconds: number) => {
    const watts = curve?.efforts?.[seconds];
    return watts == null ? null : Math.round(watts);
  };
  return KEY_DURATIONS.map(({ seconds, label }) => ({ seconds, label, a: value(a, seconds), b: value(b, seconds) }));
}

type Translate = ReturnType<typeof analysisPageMessages.useT>;

export interface Conclusion { key: string; label: string; description: string }

/** Plain-language takeaways from the comparison; each one only when its data exists. */
export function buildConclusions(
  { load, timeA, timeB, power }: { load: PmcData[]; timeA: number; timeB: number; power: PowerRow[] },
  t: Translate,
): Conclusion[] {
  const out: Conclusion[] = [];
  const ctl = load.map(point => point.ctl).filter((value): value is number => value != null);
  if (ctl.length > 1) {
    const first = Math.round(ctl[0]!);
    const last = Math.round(ctl[ctl.length - 1]!);
    const key = last - first >= 1 ? 'conclusionCtlUp' : last - first <= -1 ? 'conclusionCtlDown' : 'conclusionCtlFlat';
    out.push({ key: 'ctl', label: t(key), description: t('conclusionCtlDescription', { from: first, to: last }) });
  }
  if (timeA > 0) {
    const change = (timeB - timeA) / timeA;
    const pct = new Intl.NumberFormat(getLocale(), { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(change);
    const key = change >= 0.05 ? 'conclusionVolumeUp' : change <= -0.05 ? 'conclusionVolumeDown' : 'conclusionVolumeFlat';
    out.push({
      key: 'volume', label: t(key, { change: pct }),
      description: t('conclusionVolumeDescription', { from: `${Math.round(timeA / 3600)} h`, to: `${Math.round(timeB / 3600)} h` }),
    });
  }
  const both = power.filter((row): row is PowerRow & { a: number; b: number } => row.a != null && row.b != null);
  if (both.length > 0) {
    const better = both.filter(row => row.b > row.a).length;
    const worse = both.filter(row => row.b < row.a).length;
    const largest = both.reduce((top, row) => (Math.abs(row.b - row.a) > Math.abs(top.b - top.a) ? row : top));
    const key = better > worse ? 'conclusionPowerUp' : worse > better ? 'conclusionPowerDown' : 'conclusionPowerFlat';
    out.push({
      key: 'power', label: t(key, { better, worse, total: both.length }),
      description: t('conclusionPowerDescription', { duration: largest.label, change: signed(largest.b - largest.a, ' W') }),
    });
  }
  return out;
}
