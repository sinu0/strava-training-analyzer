import type { LoadBar, PmcPoint, Tone } from '@/ui';
import { formatDate, formatNumber } from '@/utils/formatters';
import { parseLocalDate } from '@/utils/localDate';

import { addDays, formatDateRange, scenarioVerdict, scenarioWeeks } from './planMath';

import type { planMessages } from './messages';
import type { LoadScenario } from './useLoadScenario';

type PlanT = ReturnType<typeof planMessages.useT>;
export type RangePreset = '6w' | '3m' | 'custom';

const PRESET_DAYS: Record<Exclude<RangePreset, 'custom'>, number> = { '6w': 41, '3m': 90 };

/** Last day of a preset range that starts on `from` (6 weeks, 13 weeks). */
export function presetEnd(from: string, preset: Exclude<RangePreset, 'custom'>): string {
  return addDays(from, PRESET_DAYS[preset]);
}

export function rangePreset(from: string, to: string): RangePreset {
  return (Object.keys(PRESET_DAYS) as Array<Exclude<RangePreset, 'custom'>>).find((preset) => presetEnd(from, preset) === to) ?? 'custom';
}

export interface ScenarioKpi {
  key: 'ctl' | 'atl' | 'form';
  label: string;
  value: string;
  delta: string;
  tone: Tone;
}

export interface ScenarioWeekTile {
  key: string;
  title: string;
  range: string;
  bars: LoadBar[];
  barsLabel: string;
  ctl: string;
  atl: string;
  form: string;
  formTone: Tone;
  /** The week of the target event. */
  highlight: boolean;
}

export interface ScenarioViewModel {
  kpis: ScenarioKpi[];
  verdict: { title: string; description: string };
  points: PmcPoint[];
  marker: { at: string; label: string } | null;
  weeks: ScenarioWeekTile[];
  conclusions: Array<{ text: string; tone: 'success' | 'info' | 'warning' }>;
  chartLabel: string;
}

export interface ScenarioModelInput {
  /** An `AVAILABLE` scenario: the API's, or the browser simulation over the plan. */
  scenario: LoadScenario;
  /** The typed starting CTL of a browser simulation (no CTL/ATL before the range). */
  startCtl?: number;
  /** Date of the target event; marked when inside the range. */
  target?: string | null;
  t: PlanT;
  locale: string;
}

const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.round(Math.abs(value))}`;
const at = parseLocalDate;

export function buildScenarioModel({ scenario, startCtl, target, t, locale }: ScenarioModelInput): ScenarioViewModel {
  const { points } = scenario;
  const fmt = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 0 });
  const short = (date: string) => at(date).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  const dayMonth = (date: string) => at(date).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
  const first = points[0];
  const last = points[points.length - 1] ?? { ctl: 0, atl: 0, form: 0 };
  const start = { ctl: startCtl ?? first?.ctl ?? 0, atl: startCtl ?? first?.atl ?? 0, form: startCtl == null ? first?.form ?? 0 : 0 };
  const goal = target && target >= scenario.from && target <= scenario.to ? points.find((point) => point.date === target) : undefined;
  const weeks = scenarioWeeks(points);
  const peak = weeks.reduce((best, week, index) => (week.atl > (weeks[best]?.atl ?? -Infinity) ? index : best), 0);
  const tone = (delta: number, higherIsBetter: boolean): Tone => ((higherIsBetter ? delta >= 0 : delta <= 0) ? 'success' : 'error');

  const conclusions: ScenarioViewModel['conclusions'] = [];
  if (weeks[peak] && Math.round(weeks[peak].atl) > 0) conclusions.push({ text: t('peakWeek', { index: peak + 1, atl: fmt(weeks[peak].atl) }), tone: 'info' });
  if (goal) {
    conclusions.push(goal.form >= -10
      ? { text: t('targetFresh', { date: dayMonth(goal.date), form: signed(goal.form) }), tone: 'success' }
      : { text: t('targetTired', { date: dayMonth(goal.date), form: signed(goal.form) }), tone: 'warning' });
  }
  conclusions.push(...scenario.assumptions.map((text) => ({ text, tone: 'info' as const })));

  return {
    kpis: [
      { key: 'ctl', label: t('ctlLabel'), value: fmt(last.ctl), delta: signed(last.ctl - start.ctl), tone: tone(last.ctl - start.ctl, true) },
      { key: 'atl', label: t('atlLabel'), value: fmt(last.atl), delta: signed(last.atl - start.atl), tone: tone(last.atl - start.atl, false) },
      { key: 'form', label: t('formLabel'), value: signed(last.form), delta: signed(last.form - start.form), tone: tone(last.form - start.form, true) },
    ],
    verdict: {
      title: t(`verdict.${scenarioVerdict(points, start.ctl)}`),
      description: t('verdictDescription', { fromCtl: fmt(start.ctl), toCtl: fmt(last.ctl), form: signed(last.form) }),
    },
    points: points.map((point) => ({ label: short(point.date), ctl: point.ctl, atl: point.atl, form: point.form })),
    marker: goal ? { at: short(goal.date), label: t('targetMarker', { date: dayMonth(goal.date) }) } : null,
    weeks: weeks.map((week, index) => {
      const range = formatDateRange(locale, week.from, week.to, 'short');
      const bars = points.slice(index * 7, index * 7 + 7).map((point) => ({ value: point.plannedTss }));
      return {
        key: week.from,
        title: t('weekRow', { index: index + 1 }),
        range,
        bars,
        barsLabel: t('weekBarsAria', { range, values: bars.map((bar) => Math.round(bar.value)).join(', ') }),
        ctl: fmt(week.ctl),
        atl: fmt(week.atl),
        form: signed(week.form),
        formTone: week.form > 0 ? 'success' : week.form < 0 ? 'error' : 'neutral',
        highlight: Boolean(goal && goal.date >= week.from && goal.date <= week.to),
      };
    }),
    conclusions,
    chartLabel: `${t('chartAriaLabelBase', { from: formatDate(scenario.from), to: formatDate(scenario.to) })}${t('chartAriaLabelValues', { ctl: formatNumber(last.ctl), atl: formatNumber(last.atl), form: formatNumber(last.form) })}`,
  };
}
