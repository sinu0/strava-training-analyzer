import { toProfileSegments } from '@/features/workout/chart/workoutChartUtils';
import type { WorkoutCategory, WorkoutTemplate } from '@/types/training';
import type { PowerProfileSegment } from '@/ui';
import { formatDuration } from '@/utils/formatters';
import { CATEGORY_LABELS } from '@/utils/workoutCategory';

import type { planMessages } from './messages';

type PlanT = ReturnType<typeof planMessages.useT>;
export type LibraryBand = '' | 'low' | 'mid' | 'high';
export type LibrarySort = '' | 'duration' | 'tss' | 'intensity';

export interface LibraryFilters {
  category: WorkoutCategory | '';
  query: string;
  duration: LibraryBand;
  tss: LibraryBand;
  intensity: LibraryBand;
  sort: LibrarySort;
}

export const NO_FILTERS: LibraryFilters = { category: '', query: '', duration: '', tss: '', intensity: '', sort: '' };

/** Upper bounds of the low and mid bands: minutes, TSS, IF. */
export const BANDS = { duration: [60, 90], tss: [50, 90], intensity: [0.75, 0.85] } as const;

export interface LibraryRow {
  id: string;
  name: string;
  category: string;
  profile: PowerProfileSegment[];
  profileLabel: string;
  duration: string;
  tss: string;
  intensity: string;
  selected: boolean;
}

export interface LibraryDetail {
  id: string;
  name: string;
  category: string;
  intensity: string;
  description: string | null;
  figures: Array<{ key: string; value: string; unit: string; label: string }>;
  profile: PowerProfileSegment[];
  profileLabel: string;
  ticks: Array<{ at: number; label: string }>;
}

export interface LibraryViewModel {
  total: { value: string; unit: string };
  types: { value: string; unit: string };
  categories: Array<{ value: WorkoutCategory | ''; label: string; count: number }>;
  rows: LibraryRow[];
  selected: LibraryDetail | null;
  /** Some filter is set (offers "Wyczyść filtry"). */
  filtered: boolean;
}

export interface LibraryModelInput {
  templates: WorkoutTemplate[];
  filters: LibraryFilters;
  selectedId: string | null;
  t: PlanT;
  locale: string;
}

const CATEGORIES = Object.keys(CATEGORY_LABELS) as WorkoutCategory[];
const SORT_KEY: Record<Exclude<LibrarySort, ''>, (template: WorkoutTemplate) => number> = {
  duration: (template) => template.targetDurationMin, tss: (template) => template.targetTss, intensity: (template) => template.intensityFactor,
};

export function band(value: number, [low, mid]: readonly [number, number]): Exclude<LibraryBand, ''> {
  return value <= low ? 'low' : value <= mid ? 'mid' : 'high';
}

const clock = (seconds: number) => formatDuration(seconds, 'compact');

export function buildLibraryModel({ templates, filters, selectedId, t, locale }: LibraryModelInput): LibraryViewModel {
  const ifFormat = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const needle = filters.query.trim().toLocaleLowerCase(locale);
  const counts = new Map(CATEGORIES.map((category) => [category, templates.filter((template) => template.category === category).length]));
  const matches = templates.filter((template) => (!filters.category || template.category === filters.category)
    && (!needle || template.name.toLocaleLowerCase(locale).includes(needle))
    && (!filters.duration || band(template.targetDurationMin, BANDS.duration) === filters.duration)
    && (!filters.tss || band(template.targetTss, BANDS.tss) === filters.tss)
    && (!filters.intensity || band(template.intensityFactor, BANDS.intensity) === filters.intensity));
  const sortKey = filters.sort ? SORT_KEY[filters.sort] : null;
  const visible = sortKey ? [...matches].sort((a, b) => sortKey(b) - sortKey(a)) : matches;
  const picked = visible.find((template) => template.id === selectedId) ?? visible[0] ?? null;
  const profileLabel = (template: WorkoutTemplate) => t('profileAria', { name: template.name, minutes: template.targetDurationMin });
  const typeCount = [...counts.values()].filter(Boolean).length;

  return {
    total: { value: String(templates.length), unit: t('sessionsUnit', { count: templates.length }) },
    types: { value: String(typeCount), unit: t('typesUnit', { count: typeCount }) },
    categories: [
      { value: '', label: t('allCategories'), count: templates.length },
      ...CATEGORIES.filter((category) => counts.get(category)).map((category) => ({ value: category, label: CATEGORY_LABELS[category], count: counts.get(category) ?? 0 })),
    ],
    rows: visible.map((template) => ({
      id: template.id,
      name: template.name,
      category: CATEGORY_LABELS[template.category],
      profile: toProfileSegments(template.steps),
      profileLabel: profileLabel(template),
      duration: `${template.targetDurationMin} ${t('minutesUnit')}`,
      tss: `${template.targetTss} TSS`,
      intensity: `${ifFormat.format(template.intensityFactor)} IF`,
      selected: template.id === picked?.id,
    })),
    selected: picked ? (() => {
      const total = picked.targetDurationMin * 60;
      const step = total <= 5400 ? 900 : 1800;
      return {
        id: picked.id,
        name: picked.name,
        category: CATEGORY_LABELS[picked.category],
        intensity: t(`intensityLevel.${band(picked.intensityFactor, BANDS.intensity)}`),
        description: picked.description,
        figures: [
          { key: 'duration', value: String(picked.targetDurationMin), unit: t('minutesUnit'), label: t('durationCaption') },
          { key: 'tss', value: String(picked.targetTss), unit: 'TSS', label: t('loadCaption') },
          { key: 'intensity', value: ifFormat.format(picked.intensityFactor), unit: 'IF', label: t('intensityCaption') },
        ],
        profile: toProfileSegments(picked.steps),
        profileLabel: profileLabel(picked),
        ticks: Array.from({ length: Math.floor(total / step) + 1 }, (_, index) => ({ at: index * step, label: clock(index * step) })),
      };
    })() : null,
    filtered: Boolean(filters.category || needle || filters.duration || filters.tss || filters.intensity),
  };
}
