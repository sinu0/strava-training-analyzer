import type { WeightOverview, WeightRecord } from '@/types/weight';
import { formatDay, formatNumber } from '@/utils/formatters';
import { localDate } from '@/utils/localDate';

import type { weightMessages } from './messages';

type Translate = ReturnType<typeof weightMessages.useT>;

export type WeightRowKey = 'weeklyChange' | 'tdee' | 'balance' | 'targetIntake' | 'trainingCalories' | 'recommendedIntake' | 'confidence';

export interface WeightRow {
  key: WeightRowKey;
  label: string;
  description?: string;
  /** Display-ready value; null = missing (calm dash, with `hint` as its visible label when set). */
  value: string | null;
  hint?: string;
  /** The value is a status word (model confidence): a pill, not a number. */
  pill?: boolean;
}

export interface WeightViewModel {
  verdict: string;
  current: { value: string | null; hint: string };
  goal: {
    summary: string;
    progress: { value: number; label: string; ariaLabel: string; scale: [string, string] } | null;
    weeksRemaining: string | null;
  } | null;
  rows: WeightRow[];
  chart: { points: Array<{ date: string; weight: number }>; goal: { value: number; label: string } | null };
  /** Newest first. */
  history: Array<{ id: string; date: string; notes?: string; value: string }>;
}

/** Backend sends the stable `dataConfidenceCode`; map it to message keys. */
const CONFIDENCE_KEYS: Record<string, 'low' | 'medium' | 'high'> = { LOW: 'low', MEDIUM: 'medium', HIGH: 'high' };

function goalProgress(history: WeightRecord[], current: number | null, target: number): number | null {
  if (current == null || history.length === 0) return null;
  const start = Number(history[0]!.weightKg);
  const total = start - target;
  if (total === 0) return 100;
  return Math.min(100, Math.max(0, ((start - current) / total) * 100));
}

/** Maps the weight overview onto the display-ready `WeightViewModel` (pure; `WeightPage` feeds it from `useWeightOverview`). */
export function buildWeightModel(overview: WeightOverview | undefined, t: Translate, locale: string, today = localDate()): WeightViewModel {
  const kgFormat = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const kg = (value: number) => kgFormat.format(value);
  const signed = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2, signDisplay: 'exceptZero' });
  const kcal = (value: number) => `${Math.round(value).toLocaleString(locale)} kcal`;
  const date = (value: string, options?: Intl.DateTimeFormatOptions) => formatDay(value, options, locale);

  const history = overview?.history ?? [];
  const goal = overview?.goal ?? null;
  const current = overview?.currentWeightKg != null ? Number(overview.currentWeightKg) : null;
  const weeklyChange = overview?.weeklyWeightChange != null ? Number(overview.weeklyWeightChange) : null;
  const target = goal ? Number(goal.targetWeightKg) : null;
  const latest = history[history.length - 1];
  const recentChange = history.length >= 2 ? Number(latest!.weightKg) - Number(history[history.length - 2]!.weightKg) : null;

  const overdue = goal != null && goal.targetDate < today;
  let verdict: string;
  if (current == null) verdict = t('page.verdictEmpty');
  else if (target == null) verdict = t('page.verdictNoGoal');
  else {
    const remaining = Math.abs(current - target);
    if (remaining < 0.05) verdict = t('page.verdictGoalReached', { target: kg(target) });
    else if (overdue) verdict = t('page.verdictGoalOverdue', { target: kg(target), remaining: kg(remaining) });
    else if (weeklyChange != null) {
      const pace = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(weeklyChange);
      verdict = t('page.verdictGoalPace', { target: kg(target), remaining: kg(remaining), pace });
    } else verdict = t('page.verdictGoal', { target: kg(target), remaining: kg(remaining) });
  }

  const progress = target != null ? goalProgress(history, current, target) : null;
  const need = overview?.dailyCaloricNeed != null ? Number(overview.dailyCaloricNeed) : null;
  const deficit = overview?.dailyDeficitOrSurplus != null ? Number(overview.dailyDeficitOrSurplus) : null;
  const intakeTarget = need != null && deficit != null ? need - deficit : null;
  const confidenceKey = overview?.dataConfidenceCode ? CONFIDENCE_KEYS[overview.dataConfidenceCode] : undefined;

  const rows: WeightRow[] = [
    { key: 'weeklyChange', label: t('overview.weeklyWeightChange'), description: t('overview.kgPerWeek'), value: weeklyChange != null ? signed.format(weeklyChange) : null },
    { key: 'tdee', label: t('overview.tdee'), description: overview?.energyNeedPartial && need != null ? t('overview.caloricNeedPartial') : t('overview.caloricNeed'), value: need != null ? kcal(need) : null,
      hint: current == null ? t('overview.addWeightHint') : need == null ? t('overview.profileHint') : t('overview.setGoalHint') },
    { key: 'balance', label: deficit == null || deficit === 0 ? t('overview.maintenance') : deficit > 0 ? t('overview.dailyDeficit') : t('overview.dailySurplus'),
      value: deficit != null && goal ? kcal(Math.abs(deficit)) : null },
    { key: 'targetIntake', label: t('overview.targetIntake'), description: t('overview.targetIntakeHint'), value: intakeTarget != null && goal ? kcal(intakeTarget) : null },
    { key: 'trainingCalories', label: t('overview.trainingCalories'), description: t('overview.perWeek'),
      value: overview?.weeklyTrainingCalories != null ? kcal(Number(overview.weeklyTrainingCalories)) : null },
    { key: 'recommendedIntake', label: t('overview.recommendedIntake'), description: t('overview.perDay'),
      value: overview?.recommendedDailyCalories != null ? kcal(Number(overview.recommendedDailyCalories)) : null },
    { key: 'confidence', label: t('overview.modelConfidence'), value: confidenceKey ? t(`overview.confidence.${confidenceKey}`) : null, pill: true },
  ];

  return {
    verdict,
    current: {
      value: current != null ? kg(current) : null,
      hint: [
        t('page.lastMeasurement', { date: latest ? date(latest.recordedDate) : t('page.noData') }),
        recentChange != null ? t('overview.recentChange', { sign: '', value: signed.format(recentChange) }) : null,
      ].filter(Boolean).join(' · '),
    },
    goal: goal && target != null ? {
      summary: t(overdue ? 'page.goalOverdue' : 'page.goalSummary', { weight: kg(target), date: date(goal.targetDate) }),
      progress: progress != null ? {
        value: progress,
        label: `${progress.toFixed(0)}%`,
        ariaLabel: t('overview.goalProgressAria', { value: progress.toFixed(0) }),
        scale: [`${kg(Number(history[0]!.weightKg))} kg`, `${kg(target)} kg`],
      } : null,
      weeksRemaining: !overdue && overview?.weeksRemaining != null ? t('overview.weeksRemaining', { count: Number(overview.weeksRemaining).toFixed(0) }) : null,
    } : null,
    rows,
    chart: {
      points: history.map((record) => ({ date: record.recordedDate, weight: Number(record.weightKg) })),
      goal: target != null ? { value: target, label: t('chart.goalLabel', { weight: formatNumber(target) }) } : null,
    },
    history: [...history].reverse().map((record) => ({
      id: record.id,
      date: date(record.recordedDate, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }),
      notes: record.notes || undefined,
      value: `${kg(Number(record.weightKg))} kg`,
    })),
  };
}
