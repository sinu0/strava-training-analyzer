import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineOutlined';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenterOutlined';
import FlagIcon from '@mui/icons-material/FlagOutlined';
import InsightsIcon from '@mui/icons-material/InsightsOutlined';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartmentOutlined';
import RestaurantIcon from '@mui/icons-material/RestaurantOutlined';
import ShowChartIcon from '@mui/icons-material/ShowChartOutlined';
import { Box, Button, IconButton, Stack, Tooltip, Typography } from '@mui/material';

import { weightMessages } from '@/components/weight/messages';
import { getLocale } from '@/i18n';
import type { WeightGoal, WeightOverview as WeightOverviewData, WeightRecord } from '@/types/weight';
import { EmptyValue, Metric, ProgressTrack, StatusList, StatusPill, StatusRow, useTokens, WidgetCell, WidgetGrid } from '@/ui';

import type { ReactNode } from 'react';

/** Backend sends Polish confidence levels; map them to message keys. */
const CONFIDENCE_KEYS: Record<string, 'low' | 'medium' | 'high'> = { niski: 'low', 'średni': 'medium', wysoki: 'high' };

function getRecentWeightChange(history: WeightRecord[]): number | null {
  if (history.length < 2) return null;
  return Number(history[history.length - 1]!.weightKg) - Number(history[history.length - 2]!.weightKg);
}

function getGoalProgress(history: WeightRecord[], currentWeight: number | null, goal: WeightGoal | null): number | null {
  if (!goal || currentWeight == null || history.length === 0) return null;
  const startWeight = Number(history[0]!.weightKg);
  const totalDifference = startWeight - Number(goal.targetWeightKg);
  if (totalDifference === 0) return 100;
  return Math.min(100, Math.max(0, ((startWeight - Number(currentWeight)) / totalDifference) * 100));
}

interface WeightOverviewProps {
  overview: WeightOverviewData | undefined;
  isDeletingGoal: boolean;
  onOpenGoalDialog: () => void;
  onDeleteGoal: () => void;
}

/**
 * Weight hero (today's weight, goal progress) next to a divided list of pace and calorie figures.
 * Missing values show a calm dash, never 0 or a warning.
 */
export default function WeightOverview({ overview, isDeletingGoal, onOpenGoalDialog, onDeleteGoal }: WeightOverviewProps) {
  const t = weightMessages.useT();
  const tokens = useTokens();
  const kg = new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const signed = new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 2, signDisplay: 'exceptZero' });
  const kcal = (value: number) => `${Math.round(value).toLocaleString(getLocale())} kcal`;
  const currentWeight = overview?.currentWeightKg ?? null;
  const goal = overview?.goal ?? null;
  const history = overview?.history ?? [];
  const latest = history[history.length - 1];
  const dailyCaloricNeed = overview?.dailyCaloricNeed ?? null;
  const dailyDeficit = overview?.dailyDeficitOrSurplus ?? null;
  const weeklyChange = overview?.weeklyWeightChange ?? null;
  const recentChange = getRecentWeightChange(history);
  const goalProgress = getGoalProgress(history, currentWeight, goal);
  const dailyCaloricTarget = dailyCaloricNeed != null && dailyDeficit != null ? Number(dailyCaloricNeed) - Number(dailyDeficit) : null;
  const balanceLabel = dailyDeficit == null || Number(dailyDeficit) === 0
    ? t('overview.maintenance')
    : Number(dailyDeficit) > 0 ? t('overview.dailyDeficit') : t('overview.dailySurplus');
  const missing = (hint?: string) => <EmptyValue label={hint ?? t('page.noData')} showLabel={Boolean(hint)} />;
  const figure = (value: ReactNode) => <Typography variant="h6" component="span" sx={{ whiteSpace: 'nowrap' }}>{value}</Typography>;
  const confidenceKey = overview?.dataConfidence ? CONFIDENCE_KEYS[overview.dataConfidence] : undefined;
  const calorieHint = currentWeight == null ? t('overview.addWeightHint') : t('overview.setGoalHint');

  return (
    <WidgetGrid>
      <WidgetCell span={6} tablet={12}>
        <Typography variant="overline" component="h2" sx={{ color: tokens.action.primaryInk, display: 'block' }}>{t('page.todayTitle')}</Typography>
        <Metric
          variant="hero"
          size="display"
          label={t('overview.currentWeight')}
          value={currentWeight != null ? kg.format(Number(currentWeight)) : missing()}
          unit={currentWeight != null ? 'kg' : undefined}
          hint={[
            t('page.lastMeasurement', { date: latest ? new Date(latest.recordedDate).toLocaleDateString(getLocale()) : t('page.noData') }),
            recentChange != null ? t('overview.recentChange', { sign: '', value: signed.format(recentChange) }) : null,
          ].filter(Boolean).join(' · ')}
        />

        <Box sx={{ mt: 4, maxWidth: 520 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
              <FlagIcon aria-hidden sx={{ color: 'text.secondary', fontSize: tokens.icon.sm }} />
              <Typography variant="body1" sx={{ fontWeight: tokens.type.weight.label }}>
                {goal
                  ? t('page.goalSummary', { weight: kg.format(Number(goal.targetWeightKg)), date: new Date(goal.targetDate).toLocaleDateString(getLocale()) })
                  : t('overview.noGoal')}
              </Typography>
            </Stack>
            {goal ? (
              <Tooltip title={t('overview.deleteGoal')} describeChild>
                <Box component="span">
                  <IconButton size="small" disabled={isDeletingGoal} onClick={onDeleteGoal} aria-label={t('overview.deleteGoal')}>
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </Box>
              </Tooltip>
            ) : (
              <Button size="small" onClick={onOpenGoalDialog}>{t('overview.setGoal')}</Button>
            )}
          </Stack>
          {goal && goalProgress != null ? (
            <Box sx={{ mt: 1.5 }}>
              <ProgressTrack
                value={goalProgress}
                ariaLabel={t('overview.goalProgressAria', { value: goalProgress.toFixed(0) })}
                label={t('overview.goalProgress')}
                valueLabel={`${goalProgress.toFixed(0)}%`}
                scale={[`${kg.format(Number(history[0]!.weightKg))} kg`, `${kg.format(Number(goal.targetWeightKg))} kg`]}
              />
              {overview?.weeksRemaining != null ? (
                <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
                  {t('overview.weeksRemaining', { count: Number(overview.weeksRemaining).toFixed(0) })}
                </Typography>
              ) : null}
            </Box>
          ) : null}
        </Box>
      </WidgetCell>

      <WidgetCell span={6} tablet={12}>
        <StatusList ariaLabel={t('overview.listLabel')}>
          <StatusRow icon={<ShowChartIcon />} label={t('overview.weeklyWeightChange')} description={t('overview.kgPerWeek')}>
            {weeklyChange != null ? figure(signed.format(Number(weeklyChange))) : missing()}
          </StatusRow>
          <StatusRow icon={<LocalFireDepartmentIcon />} label={t('overview.tdee')} description={t('overview.caloricNeed')}>
            {dailyCaloricNeed != null ? figure(kcal(Number(dailyCaloricNeed))) : missing(calorieHint)}
          </StatusRow>
          <StatusRow icon={<InsightsIcon />} label={balanceLabel}>
            {dailyDeficit != null && goal ? figure(kcal(Math.abs(Number(dailyDeficit)))) : missing()}
          </StatusRow>
          <StatusRow icon={<RestaurantIcon />} label={t('overview.targetIntake')} description={t('overview.targetIntakeHint')}>
            {dailyCaloricTarget != null && goal ? figure(kcal(dailyCaloricTarget)) : missing()}
          </StatusRow>
          <StatusRow icon={<FitnessCenterIcon />} label={t('overview.trainingCalories')} description={t('overview.perWeek')}>
            {overview?.weeklyTrainingCalories != null ? figure(kcal(Number(overview.weeklyTrainingCalories))) : missing()}
          </StatusRow>
          <StatusRow icon={<RestaurantIcon />} label={t('overview.recommendedIntake')} description={t('overview.perDay')}>
            {overview?.recommendedDailyCalories != null ? figure(kcal(Number(overview.recommendedDailyCalories))) : missing()}
          </StatusRow>
          <StatusRow icon={<InsightsIcon />} label={t('overview.modelConfidence')}>
            {confidenceKey ? <StatusPill size="sm" variant="outline" label={t(`overview.confidence.${confidenceKey}`)} /> : missing()}
          </StatusRow>
        </StatusList>
      </WidgetCell>
    </WidgetGrid>
  );
}
