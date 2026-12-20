import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineOutlined';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenterOutlined';
import FlagIcon from '@mui/icons-material/FlagOutlined';
import InsightsIcon from '@mui/icons-material/InsightsOutlined';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartmentOutlined';
import RestaurantIcon from '@mui/icons-material/RestaurantOutlined';
import ShowChartIcon from '@mui/icons-material/ShowChartOutlined';
import { Box, Button, IconButton, Pagination, Stack, Tooltip, Typography } from '@mui/material';
import { useState } from 'react';

import { getLocale } from '@/i18n';
import { EmptyState, EmptyValue, Metric, PageHeader, Panel, ProgressTrack, StatusList, StatusPill, StatusRow, TrendChart } from '@/ui';
import { getPolishPaginationAriaLabel } from '@/utils/accessibility';

import { weightMessages } from './messages';

import type { WeightRowKey, WeightViewModel } from './weightModel';
import type { SvgIconComponent } from '@mui/icons-material';

export interface WeightViewProps {
  model: WeightViewModel;
  onAddWeight: () => void;
  onEditGoal: () => void;
  onDeleteGoal: () => void;
  deletingGoal?: boolean;
}

const ROW_ICON: Record<WeightRowKey, SvgIconComponent> = {
  weeklyChange: ShowChartIcon, tdee: LocalFireDepartmentIcon, balance: InsightsIcon, targetIntake: RestaurantIcon,
  trainingCalories: FitnessCenterIcon, recommendedIntake: RestaurantIcon, confidence: InsightsIcon,
};
const PAGE_SIZE = 10;
const shortDate = (value: string) => new Date(value).toLocaleDateString(getLocale(), { month: 'short', day: 'numeric' });

/**
 * The weight screen on the analysis chart-panel pattern: title with the verdict and the two actions, today's weight with
 * the goal beside pace and calories, the weight chart, the measurements. Props only — `WeightPage` maps the hook.
 */
export default function WeightView({ model, onAddWeight, onEditGoal, onDeleteGoal, deletingGoal = false }: WeightViewProps) {
  const t = weightMessages.useT();
  const [page, setPage] = useState(1);
  const { current, goal, chart } = model;
  const pageCount = Math.max(1, Math.ceil(model.history.length / PAGE_SIZE));
  const figure = (value: string) => <Typography variant="h6" component="span" sx={{ whiteSpace: 'nowrap' }}>{value}</Typography>;

  return (
    <Box>
      <Box data-section="header">
        <PageHeader title={t('page.title')} description={model.verdict} actions={(
          <>
            <Button variant="outlined" startIcon={<FlagIcon />} onClick={onEditGoal} size="small">{goal ? t('page.changeGoal') : t('page.setGoal')}</Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={onAddWeight} size="small">{t('page.addWeight')}</Button>
          </>
        )} />
      </Box>

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } }}>
        <Box data-section="today" sx={{ display: 'grid' }}>
          <Panel variant="hero" title={t('page.todayTitle')} icon={<FitnessCenterIcon />} iconTone="primary">
            <Metric variant="hero" size="display" label={t('overview.currentWeight')}
              value={current.value ?? <EmptyValue label={t('page.noData')} />} unit={current.value ? 'kg' : undefined} hint={current.hint} />
            <Box sx={{ mt: 3, maxWidth: 520 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
                  <FlagIcon aria-hidden fontSize="small" color="action" />
                  <Typography variant="body1">{goal ? goal.summary : t('overview.noGoal')}</Typography>
                </Stack>
                {goal ? (
                  <Tooltip title={t('overview.deleteGoal')} describeChild>
                    <Box component="span">
                      <IconButton size="small" disabled={deletingGoal} onClick={onDeleteGoal} aria-label={t('overview.deleteGoal')}>
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </Tooltip>
                ) : <Button size="small" onClick={onEditGoal}>{t('overview.setGoal')}</Button>}
              </Stack>
              {goal?.progress ? (
                <Box sx={{ mt: 1.5 }}>
                  <ProgressTrack value={goal.progress.value} ariaLabel={goal.progress.ariaLabel} label={t('overview.goalProgress')}
                    valueLabel={goal.progress.label} scale={goal.progress.scale} />
                  {goal.weeksRemaining ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{goal.weeksRemaining}</Typography> : null}
                </Box>
              ) : null}
            </Box>
          </Panel>
        </Box>

        <Box data-section="rates" sx={{ display: 'grid' }}>
          <Panel title={t('overview.listLabel')} icon={<LocalFireDepartmentIcon />}>
            <StatusList ariaLabel={t('overview.listLabel')}>
              {model.rows.map((row) => {
                const Icon = ROW_ICON[row.key];
                return (
                  <StatusRow key={row.key} icon={<Icon />} label={row.label} description={row.description}>
                    {row.value == null ? <EmptyValue label={row.hint ?? t('page.noData')} showLabel={Boolean(row.hint)} />
                      : row.pill ? <StatusPill size="sm" variant="outline" label={row.value} /> : figure(row.value)}
                  </StatusRow>
                );
              })}
            </StatusList>
          </Panel>
        </Box>

        <Box data-section="chart" sx={{ gridColumn: '1 / -1' }}>
          <Panel title={t('chart.title')} icon={<ShowChartIcon />} iconTone="primary">
            {chart.points.length ? (
              <TrendChart data={chart.points} xKey="date" series={[{ key: 'weight', label: t('chart.tooltipLabel') }]} unit="kg"
                yDomain={['dataMin - 1', 'dataMax + 1']} reference={chart.goal} formatX={shortDate} ariaLabel={t('chart.aria')} height={300} />
            ) : <EmptyState title={t('chart.emptyTitle')} description={t('chart.emptyDescription')} />}
          </Panel>
        </Box>

        {model.history.length ? (
          <Box data-section="history" sx={{ gridColumn: '1 / -1' }}>
            <Panel title={t('history.title')}>
              <StatusList ariaLabel={t('history.title')}>
                {model.history.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((record) => (
                  <StatusRow key={record.id} label={record.date} description={record.notes}>{figure(record.value)}</StatusRow>
                ))}
              </StatusList>
              {pageCount > 1 ? (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mt: 2 }}>
                  <Typography variant="caption" color="text.secondary">{t('history.page', { page, count: pageCount })}</Typography>
                  <Pagination count={pageCount} page={page} onChange={(_, next) => setPage(next)} size="small" color="primary"
                    getItemAriaLabel={getPolishPaginationAriaLabel} />
                </Box>
              ) : null}
            </Panel>
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}
