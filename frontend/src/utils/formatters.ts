import { getLocale } from '@/i18n';
/**
 * Three duration styles; units (h, min, s) are the same in Polish and English, so they are literals.
 * clock   1:05:30 / 5:30       live workout, laps, segment times, elapsed counters
 * text    1 h 05 min / 45 min / 40 s   descriptions, lists, detail figures
 * compact 1h05 / 45m / 40s     tiles, chart axes, tight badges
 */
export type DurationStyle = 'clock' | 'text' | 'compact';

const pad = (n: number) => String(n).padStart(2, '0');

/** Null, undefined and NaN give '—'; negatives count as 0. */
export function formatDuration(seconds: number | null | undefined, style: DurationStyle): string {
  if (seconds == null || Number.isNaN(seconds)) return '—';
  const total = Math.max(0, seconds);
  if (style === 'clock') {
    const t = Math.round(total);
    const h = Math.floor(t / 3600);
    return h ? `${h}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}` : `${Math.floor(t / 60)}:${pad(t % 60)}`;
  }
  if (total < 60) return style === 'text' ? `${Math.round(total)} s` : `${Math.round(total)}s`;
  const minutes = Math.round(total / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (style === 'text') return h ? `${h} h ${pad(m)} min` : `${m} min`;
  return h ? `${h}h${pad(m)}` : `${m}m`;
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toLocaleString(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
  return `${Math.round(meters)} m`;
}

export function formatPower(watts: number): string {
  return `${Math.round(watts)} W`;
}

export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString(getLocale(), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatNumber(value: number, decimals = 1): string {
  return value.toFixed(decimals);
}
