import { toProfileSegments } from '@/features/workout/chart/workoutChartUtils';
import type { CalendarActivity, CalendarDay, TrainingPlan, WorkoutCategory } from '@/types/training';
import type { CalendarDayState, LoadBar, PowerProfileSegment, ProfileTick, Tone } from '@/ui';
import { parseLocalDate } from '@/utils/localDate';
import { CATEGORY_LABELS } from '@/utils/workoutCategory';

import { addDays, dayPlans, formatDateRange, plannedMinutes, plannedTss, weekOf } from './planMath';

import type { planMessages } from './messages';

type PlanT = ReturnType<typeof planMessages.useT>;
export type PlanDayState = Extract<CalendarDayState, 'done' | 'planned' | 'rest' | 'missed'>;

export interface CalendarCell {
  date: string;
  day: number;
  /** A day of the neighbouring month that fills the grid. */
  outside: boolean;
  today: boolean;
  selected: boolean;
  state: CalendarDayState;
  ariaLabel: string;
}

export interface CalendarWeekRow {
  date: string;
  weekday: string;
  dateLabel: string;
  state: PlanDayState;
  title: string;
  meta: string;
  done: boolean;
  selected: boolean;
  ariaLabel: string;
}

export interface CalendarFigure {
  label: string;
  value: string;
  description?: string;
}

export interface CalendarDayDetail {
  dateLabel: string;
  title: string;
  status: { label: string; tone: Tone } | null;
  /** "45 min · Regeneracja". */
  summary: string | null;
  description: string | null;
  figures: CalendarFigure[];
  /** Ride, compliance, execution and the adjustment suggestion, when there. */
  rows: CalendarFigure[];
  profile: PowerProfileSegment[];
  /** The plan "Oznacz jako wykonaną" completes; null when nothing is open. */
  completeId: string | null;
}

export interface CalendarViewModel {
  monthLabel: string;
  weekdays: string[];
  weeks: CalendarCell[][];
  load: { value: string; delta: { text: string; tone: Tone } | null; bars: LoadBar[]; ariaLabel: string };
  season: { title: string; detail: string } | null;
  week: { title: string; range: string; tss: string; time: string; km: string; done: number | null; rows: CalendarWeekRow[] };
  day: CalendarDayDetail;
  /** `partial`: the 7-day window holds a ride without TSS, so the value is a lower bound. */
  rhythm: { values: number[]; partial: boolean[]; marker: number; ticks: ProfileTick[]; current: number; ariaLabel: string };
  ahead: Array<{ key: 'load' | 'quality' | 'rest'; title: string; detail: string }>;
}

export interface CalendarModelInput {
  /** First day of the shown month (YYYY-MM-01). */
  month: string;
  selected: string;
  today: string;
  /** Days of the month grid and of `loadWindow(today)`, merged by date. */
  days: CalendarDay[];
  /** The training goal ("Rozwój FTP") and its deadline, from the training context. */
  season?: { goal: string; deadline?: string | null } | null;
  t: PlanT;
  locale: string;
}

const STATUS_TONE: Record<TrainingPlan['status'], Tone> = { PLANNED: 'info', COMPLETED: 'success', SKIPPED: 'error', PARTIAL: 'warning' };
const QUALITY = new Set<string>(['SWEET_SPOT', 'THRESHOLD', 'VO2MAX', 'ANAEROBIC', 'SPRINT']);

const at = parseLocalDate;
const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);
const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${String(Math.round(minutes % 60)).padStart(2, '0')} h`;
const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.round(Math.abs(value))}`;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
/** Sum of the known values; null when none is known (an unknown total is not 0). */
/** "60 min · 45 TSS"; a ride without TSS leaves the sum a lower bound ("≥45") or out when none is known. */
const rideMeta = (t: PlanT, minutes: number, tss: Array<number | null | undefined>) => {
  const known = sumKnown(tss);
  if (known == null) return t('sessionMetaNoTss', { minutes });
  const gaps = tss.some((value) => value == null);
  return t('sessionMeta', { minutes, tss: gaps ? `≥${Math.round(known)}` : Math.round(known) });
};

const sumKnown = (values: Array<number | null | undefined>) => {
  const known = values.filter((value): value is number => value != null);
  return known.length ? sum(known) : null;
};
const categoryLabel = (type: string | null) => (type && type in CATEGORY_LABELS ? CATEGORY_LABELS[type as WorkoutCategory] : null);

export function planName(plan: TrainingPlan): string {
  return plan.workoutTemplateName ?? categoryLabel(plan.plannedType) ?? plan.plannedType ?? '';
}

/**
 * Rides of a day: the activity list (an empty list means none that day); the single matched ride only when there is
 * no list. A plan's `actual` may be a ride from another day, so it must not count here again.
 */
function rides(day: CalendarDay | undefined): CalendarActivity[] {
  return day?.activities ?? (day?.actual ? [day.actual] : []);
}

/**
 * State of a calendar day (docs/plans/ui-redesign-v2.md): a ride or a completed plan = done; nothing planned = rest;
 * a past day whose plan has no ride = missed; anything else ahead = planned.
 */
export function dayState(day: CalendarDay | undefined, date: string, today: string): PlanDayState {
  const plans = dayPlans(day);
  if (rides(day).length || plans.some((plan) => plan.status === 'COMPLETED' || plan.status === 'PARTIAL')) return 'done';
  if (!plans.length) return 'rest';
  return date < today ? 'missed' : 'planned';
}

/** Load of a day: what was ridden, or what is planned for today and later; a missed past day counts 0. */
function dayLoad(day: CalendarDay | undefined, date: string, today: string) {
  const ridden = rides(day);
  if (ridden.length) return sum(ridden.map((ride) => ride.tss ?? 0));
  return date >= today ? plannedTss(day) : 0;
}

function dayMinutes(day: CalendarDay | undefined, date: string, today: string) {
  const ridden = rides(day);
  if (ridden.length) return sum(ridden.map((ride) => ride.durationMin ?? 0));
  return date >= today ? plannedMinutes(day) : 0;
}

/** The month grid: Monday-first weeks from the week of the 1st to the week of the last day. */
export function monthRange(month: string): { from: string; to: string } {
  const [year, index] = month.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(year, index, 0)).toISOString().slice(0, 10);
  return { from: weekOf(month)[0]!, to: weekOf(last)[6]! };
}

/** Days the load band, the week bars and the next two weeks read: five weeks back to three weeks ahead. */
export function loadWindow(today: string): { from: string; to: string } {
  const monday = weekOf(today)[0]!;
  return { from: addDays(monday, -35), to: addDays(monday, 20) };
}

export function buildCalendarModel({ month, selected, today, days, season, t, locale }: CalendarModelInput): CalendarViewModel {
  const byDate = new Map(days.map((day) => [day.date, day]));
  const get = (date: string) => byDate.get(date);
  const state = (date: string) => dayState(get(date), date, today);
  const load = (date: string) => dayLoad(get(date), date, today);
  const format = (date: string, options: Intl.DateTimeFormatOptions) => at(date).toLocaleDateString(locale, options);
  const short = (date: string) => format(date, { day: 'numeric', month: 'short' });
  const weekLoad = (monday: string) => Math.round(sum(weekOf(monday).map(load)));
  // a ride without TSS counts 0, so such a week's load is only a lower bound: say so with "≥"
  const weekGaps = (monday: string) => weekOf(monday).some((date) => rides(get(date)).some((ride) => ride.tss == null));
  const atLeast = (value: number, gaps: boolean) => (gaps ? `≥${value}` : String(value));

  const summaryOf = (date: string) => {
    const plans = dayPlans(get(date));
    const current = state(date);
    const names = plans.length ? plans.map((plan) => `${planName(plan)} ${plan.plannedTss ?? ''}`.trim()).join(', ')
      : rides(get(date)).map((ride) => ride.name).join(', ') || t('restDay');
    return current === 'rest' ? names : `${names} · ${t(`stateLabel.${current}`)}`;
  };

  // month grid
  const { from: gridFrom, to: gridTo } = monthRange(month);
  const weeks: CalendarCell[][] = [];
  for (let monday = gridFrom; monday <= gridTo; monday = addDays(monday, 7)) {
    weeks.push(weekOf(monday).map((date) => {
      const outside = date.slice(0, 7) !== month.slice(0, 7);
      return {
        date, day: Number(date.slice(8)), outside, today: date === today, selected: date === selected,
        state: outside ? 'none' : state(date),
        ariaLabel: t('calendarDayAria', { date: format(date, { day: 'numeric', month: 'long', year: 'numeric' }), summary: summaryOf(date) }),
      };
    }));
  }

  // header: this week's load against the five before it
  const thisMonday = weekOf(today)[0]!;
  const mondays = Array.from({ length: 6 }, (_, index) => addDays(thisMonday, (index - 5) * 7));
  const barGaps = mondays.map(weekGaps);
  const bars = mondays.map((monday, index) => ({ label: short(monday), value: weekLoad(monday), current: monday === thisMonday, partial: barGaps[index] }));
  const current = bars[5]!.value;
  const previous = bars[4]!.value;
  const change = previous ? (current - previous) / previous : null;

  // selected week
  const week = weekOf(selected);
  const ridden = sum(week.map((date) => (rides(get(date)).length ? load(date) : 0)));
  const weekTss = sum(week.map(load));
  const weekRides = week.flatMap((date) => rides(get(date)));
  const tssGaps = weekRides.some((ride) => ride.tss == null);
  const weekKm = sumKnown(weekRides.map((ride) => ride.distanceKm));
  const rows = week.map((date): CalendarWeekRow => {
    const day = get(date);
    const plans = dayPlans(day);
    const dayRides = rides(day);
    const rowState = state(date);
    const title = plans.length ? plans.map(planName).join(' + ') : dayRides.map((ride) => ride.name).join(' + ') || t('restDay');
    const meta = plans.length ? t('sessionMeta', { minutes: plannedMinutes(day), tss: Math.round(plannedTss(day)) })
      : dayRides.length ? rideMeta(t, Math.round(dayMinutes(day, date, today)), dayRides.map((ride) => ride.tss)) : '';
    return {
      date, weekday: t('weekdays').split(' ')[(at(date).getDay() + 6) % 7] ?? '', dateLabel: format(date, { day: '2-digit', month: '2-digit' }),
      state: rowState, title, meta, done: rowState === 'done', selected: date === selected,
      ariaLabel: t('calendarDayAria', { date: format(date, { weekday: 'long', day: 'numeric', month: 'long' }), summary: summaryOf(date) }),
    };
  });

  // rhythm: rolling 7-day load over four weeks back, this week and the next
  const bandFrom = addDays(thisMonday, -28);
  const values = Array.from({ length: 42 }, (_, index) => {
    const date = addDays(bandFrom, index);
    return Math.round(sum(Array.from({ length: 7 }, (_, back) => load(addDays(date, -back)))));
  });
  const partial = Array.from({ length: 42 }, (_, index) => Array.from({ length: 7 }, (_, back) => addDays(bandFrom, index - back))
    .some((date) => rides(get(date)).some((ride) => ride.tss == null)));

  // the next 14 days
  const next = Array.from({ length: 14 }, (_, index) => addDays(today, index));
  const nextPlans = next.flatMap((date) => dayPlans(get(date)));
  const quality = nextPlans.filter((plan) => QUALITY.has(plan.plannedType ?? ''));
  const qualityNames = [...new Set(quality.map((plan) => categoryLabel(plan.plannedType) ?? planName(plan)))];

  return {
    monthLabel: capitalize(at(month).toLocaleDateString(locale, { month: 'long', year: 'numeric' })),
    weekdays: t('weekdays').split(' '),
    weeks,
    load: {
      value: atLeast(current, barGaps[5]!),
      // comparing two weeks when either is a lower bound would invent a trend
      delta: change == null || barGaps[4] || barGaps[5] ? null : {
        text: new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(change),
        tone: change >= 0 ? 'primary' : 'neutral',
      },
      bars,
      ariaLabel: t('loadBarsAria', { values: bars.map((bar, index) => `${bar.label} ${atLeast(bar.value, barGaps[index]!)}`).join(', ') }),
    },
    season: season ? {
      title: season.goal,
      detail: season.deadline
        ? t('seasonDeadline', {
          weeks: Math.max(0, Math.ceil((at(season.deadline).getTime() - at(today).getTime()) / (7 * 86_400_000))),
          date: format(season.deadline, { day: '2-digit', month: '2-digit', year: 'numeric' }),
        })
        : t('seasonNoDeadline'),
    } : null,
    week: {
      title: week.includes(today) ? t('thisWeek') : t('selectedWeek'),
      range: formatDateRange(locale, week[0]!, week[6]!, 'long'),
      tss: !tssGaps ? String(Math.round(weekTss)) : weekTss > 0 ? `≥${Math.round(weekTss)}` : '—',
      time: clock(sum(week.map((date) => dayMinutes(get(date), date, today)))),
      km: weekKm == null && weekRides.length ? '—' : String(Math.round(weekKm ?? 0)),
      done: tssGaps ? null : weekTss ? Math.round((ridden / weekTss) * 100) : 0,
      rows,
    },
    day: dayDetail(get(selected), selected, state(selected), t, locale),
    rhythm: {
      values,
      partial,
      marker: Math.round((at(today).getTime() - at(bandFrom).getTime()) / 86_400_000),
      ticks: Array.from({ length: 6 }, (_, index) => ({ label: short(addDays(bandFrom, index * 7)), sub: t('weekTick', { index: index + 1 }) })),
      current: 4,
      ariaLabel: t('rhythmAria', { from: short(bandFrom), to: short(addDays(bandFrom, 41)) }) + (partial.some(Boolean) ? ` ${t('rhythmPartial')}` : ''),
    },
    ahead: [
      { key: 'load', title: t('ahead.load', { tss: Math.round(sum(nextPlans.map((plan) => plan.plannedTss ?? 0))) }), detail: t('ahead.sessions', { count: nextPlans.length }) },
      { key: 'quality', title: t('ahead.quality', { count: quality.length }), detail: qualityNames.join(', ') },
      { key: 'rest', title: t('ahead.rest', { count: next.filter((date) => state(date) === 'rest').length }), detail: '' },
    ],
  };
}

function dayDetail(day: CalendarDay | undefined, date: string, state: PlanDayState, t: PlanT, locale: string): CalendarDayDetail {
  const plans = dayPlans(day);
  const first = plans[0];
  // the plan's ride may fall on another day: the detail still names it
  const ridden = first && !rides(day).length && day?.actual ? [day.actual] : rides(day);
  const minutes = first ? plannedMinutes(day) : sum(ridden.map((ride) => ride.durationMin ?? 0));
  const dayTss = first ? plannedTss(day) : sumKnown(ridden.map((ride) => ride.tss));
  const dayKm = sumKnown(ridden.map((ride) => ride.distanceKm));
  const tsb = day?.projection?.projectedTsb;
  const category = first ? categoryLabel(first.plannedType) : null;
  const rows: CalendarFigure[] = [];
  if (first && ridden.length) {
    rows.push(...ridden.map((ride) => ({ label: t('rideLabel'), description: ride.name, value: ride.tss != null ? `${Math.round(ride.tss)} TSS` : t('noValue') })));
  }
  if (day?.compliance != null) rows.push({ label: t('complianceLabel'), value: `${day.compliance}%` });
  if (day?.execution) rows.push({ label: t('executionLabel'), value: day.execution.label, description: day.execution.description });
  if (day?.adjustment) rows.push({ label: t('suggestionLabel'), value: day.adjustment.title, description: day.adjustment.description });

  return {
    dateLabel: capitalize(at(date).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })),
    title: first ? plans.map(planName).join(' + ') : ridden.map((ride) => ride.name).join(' + ') || t('noPlanTitle'),
    status: first ? (state === 'missed' ? { label: t('status.SKIPPED'), tone: 'error' } : { label: t(`status.${first.status}`), tone: STATUS_TONE[first.status] })
      : ridden.length ? { label: t('status.COMPLETED'), tone: 'success' } : null,
    summary: first ? [`${minutes} ${t('minutesUnit')}`, category].filter(Boolean).join(' · ') : null,
    description: first?.plannedDescription ?? (first || ridden.length ? null : t('noPlanDescription')),
    figures: first || ridden.length ? [
      { label: t('durationLabel'), value: clock(minutes) },
      { label: t('tssLabel'), value: dayTss == null ? '—' : String(Math.round(dayTss)) },
      ...(first && tsb != null ? [{ label: t('tsbForecastLabel'), value: signed(tsb) }] : []),
      ...(!first ? [{ label: t('distanceLabel'), value: dayKm == null ? '—' : `${Math.round(dayKm)} km` }] : []),
    ] : [],
    rows,
    profile: toProfileSegments(first?.workoutStepsSnapshot ?? []),
    completeId: plans.find((plan) => plan.status === 'PLANNED')?.id ?? null,
  };
}
