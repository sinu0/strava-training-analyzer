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

/** The athlete's day (DECISIONS "Dates"): timestamps read the same wherever the browser is. */
const TIME_ZONE = 'Europe/Warsaw';

/** Date and time of a timestamp. */
export function formatDateTime(value: string | number, options?: Intl.DateTimeFormatOptions, locale = getLocale()): string {
  return new Date(value).toLocaleString(locale, { timeZone: TIME_ZONE, ...options });
}

/** Date of a timestamp; a plain `YYYY-MM-DD` keeps its day. */
export function formatDay(value: string | number, options?: Intl.DateTimeFormatOptions, locale = getLocale()): string {
  return new Date(value).toLocaleDateString(locale, { timeZone: TIME_ZONE, ...options });
}

export function formatDate(dateString: string): string {
  return formatDay(dateString, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** The `YYYY-MM-DD` a timestamp falls on (Swedish dates are written that way). */
export function dayOf(timestamp: string): string {
  return formatDay(timestamp, undefined, 'sv-SE');
}

/** First or last second of the athlete's `YYYY-MM-DD` as an API instant; undefined when it is not a date. */
export function dayBoundary(day: string, end = false): string | undefined {
  // Warsaw is UTC+1 or UTC+2 and never changes the clock at midnight, so exactly one offset lands on the asked day
  const [first, second] = end ? ['+01:00', '+02:00'] : ['+02:00', '+01:00'];
  const instant = (offset: string) => new Date(`${day}T${end ? '23:59:59' : '00:00:00'}${offset}`);
  const candidate = instant(first);
  if (Number.isNaN(candidate.getTime())) return undefined;
  return (formatDay(candidate.getTime(), undefined, 'sv-SE') === day ? candidate : instant(second)).toISOString();
}

/** Fixed decimals with the separator of the app's language. */
export function formatNumber(value: number, decimals = 1): string {
  return value.toLocaleString(getLocale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
