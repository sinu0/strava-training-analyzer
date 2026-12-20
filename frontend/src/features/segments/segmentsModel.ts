import type { SegmentFilters } from '@/hooks/useSegments';
import type { SegmentSummary } from '@/types/segments';
import { formatDuration } from '@/utils/formatters';

/** The list's state as kept in the URL (`?q=&favorite=true&distance=short&climbs=true&sort=best&page=2`). */
export interface SegmentListParams {
  query: string;
  favorite: boolean;
  /** all | short (< 1 km) | medium (1–5 km) | long (> 5 km). */
  distance: string;
  climbs: boolean;
  sort: string;
  page: number;
}

/** One segment of the catalogue table, display-ready (`SegmentsView` turns it into cells). */
export interface SegmentRow {
  id: number;
  to: string;
  name: string;
  city: string | null;
  attempts: number;
  /** "1,42 km". */
  distance: string | null;
  /** "6,1%". */
  grade: string | null;
  /** Best elapsed time "4:22". */
  best: string | null;
  favorite: boolean;
}

export const PAGE_SIZE = 30;

export function readSegmentParams(params: URLSearchParams): SegmentListParams {
  return {
    query: params.get('q') ?? '',
    favorite: params.get('favorite') === 'true',
    distance: params.get('distance') ?? 'all',
    climbs: params.get('climbs') === 'true',
    sort: params.get('sort') ?? 'recent',
    page: Math.max(0, Number(params.get('page') ?? 0)),
  };
}

/** The `GET /v2/segments` filters of the URL state (distance buckets in metres, climbs = average grade ≥ 3 %). */
export function toSegmentFilters({ query, favorite, distance, climbs, sort, page }: SegmentListParams): SegmentFilters {
  return {
    q: query || undefined,
    favorite: favorite || undefined,
    minDistanceM: distance === 'medium' ? 1000 : distance === 'long' ? 5000 : undefined,
    maxDistanceM: distance === 'short' ? 1000 : distance === 'medium' ? 5000 : undefined,
    minAverageGrade: climbs ? 3 : undefined,
    sort,
    page,
    size: PAGE_SIZE,
  };
}

const duration = (seconds: number) => formatDuration(seconds, 'clockMs');

export function toSegmentRows(items: SegmentSummary[], locale: string): SegmentRow[] {
  const km = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const grade = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return items.map((segment) => ({
    id: segment.id,
    to: `/segments/${segment.id}`,
    name: segment.name,
    city: segment.city || null,
    attempts: segment.effortCount,
    distance: segment.distanceM != null ? `${km.format(segment.distanceM / 1000)} km` : null,
    grade: segment.averageGrade != null ? `${grade.format(segment.averageGrade)}%` : null,
    best: segment.bestElapsedTimeSec != null ? duration(segment.bestElapsedTimeSec) : null,
    favorite: segment.localFavorite,
  }));
}
