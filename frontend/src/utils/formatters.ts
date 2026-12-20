import { getLocale } from '@/i18n';
/**
 * Duration styles, each pinned to the output its screen always had. Units (h, min, s) are the same
 * in Polish and English, so they are literals here, not catalog text.
 * hms 1h 2m | hmin 1h 5min | tight 1h 5min / 5min / 1h | long 1 h 5 min / 45 s
 * clock 1:37:12 / 54:36 | clockHms 1:37:12 | clockHm 1:37 | clockMs 54:36 | countdown 05:03 / 1:05:03
 * tick 5 s / 20 min / 1 h | tickMin 5 s / 60 min
 */
export type DurationStyle = 'hms' | 'hmin' | 'tight' | 'long' | 'clock' | 'clockHms' | 'clockHm' | 'clockMs' | 'countdown' | 'tick' | 'tickMin';

const pad = (n: number) => String(n).padStart(2, '0');

/** Null, undefined and NaN give '—'. */
export function formatDuration(seconds: number | null | undefined, style: DurationStyle = 'hms'): string {
  if (seconds == null || Number.isNaN(seconds)) return '—';
  const split = (total: number) => ({ h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: Math.floor(total % 60) });
  const { h, m, s } = split(style === 'countdown' ? Math.max(0, seconds) : seconds);
  switch (style) {
    case 'hms': return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${s}s` : `${s}s`;
    case 'hmin': return h === 0 ? `${m} min` : `${h}h ${m}min`;
    case 'tight': return h === 0 ? `${m}min` : m === 0 ? `${h}h` : `${h}h ${m}min`;
    case 'long': {
      if (seconds < 60) return `${seconds} s`;
      const minutes = Math.round((seconds % 3600) / 60);
      return h > 0 ? `${h} h ${minutes} min` : `${minutes} min`;
    }
    case 'clock': {
      const r = split(Math.round(seconds));
      return r.h ? `${r.h}:${pad(r.m)}:${pad(r.s)}` : `${r.m}:${pad(r.s)}`;
    }
    case 'clockHms': return `${h}:${pad(m)}:${pad(s)}`;
    case 'clockHm': return `${h}:${pad(m)}`;
    case 'clockMs': return `${Math.floor(seconds / 60)}:${pad(s)}`;
    case 'countdown': return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
    case 'tick': return seconds < 60 ? `${seconds} s` : seconds >= 3600 ? `${seconds / 3600} h` : `${seconds / 60} min`;
    case 'tickMin': return seconds < 60 ? `${seconds} s` : `${seconds / 60} min`;
  }
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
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
