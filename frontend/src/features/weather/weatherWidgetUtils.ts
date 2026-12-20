
import { localized } from '@/i18n';

export type CyclistType =
  | 'sunny'
  | 'rainy'
  | 'windy'
  | 'snowy'
  | 'foggy'
  | 'night_clear'
  | 'cloudy'
  | 'stormy'
  | 'partly_cloudy'
  | 'hot';

const SHORT_WEEKDAYS = localized({
  pl: ['Nd', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
});

export function formatDayName(dateStr: string): string {
  const date = new Date(`${dateStr}T00:00:00`);
  const dayNum = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  return `${SHORT_WEEKDAYS[date.getDay()]} ${dayNum}.${month}`;
}
