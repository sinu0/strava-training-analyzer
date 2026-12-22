import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFullOutlined';
import EditNoteIcon from '@mui/icons-material/EditNote';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FavoriteIcon from '@mui/icons-material/FavoriteBorder';
import HotelIcon from '@mui/icons-material/HotelOutlined';
import MonitorHeartIcon from '@mui/icons-material/MonitorHeartOutlined';
import SelfImprovementIcon from '@mui/icons-material/SelfImprovement';
import ShowChartIcon from '@mui/icons-material/ShowChartOutlined';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { Alert, Box, Button, CircularProgress, Collapse, Stack, TextField, Typography } from '@mui/material';
import { useRef, useState } from 'react';

import { EmptyState, EmptyValue, HeroCallout, PageHeader, Panel, ReadinessGauge, SegmentedTabs, StatusList, StatusPill, StatusRow, TrendChart } from '@/ui';

import { healthMessages } from './messages';
import SwipeableContent from './SwipeableContent';

import type { HealthMetric, HealthMetricKey, HealthTab, HealthViewModel } from './healthModel';
import type { SvgIconComponent } from '@mui/icons-material';

export interface HealthEntryField {
  key: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Accepted range, as the backend validates it. */
  min: number;
  max: number;
}

/** A filled field outside its range (an empty one is left unchanged). */
export function outOfRange(field: HealthEntryField): boolean {
  if (field.value.trim() === '') return false;
  const value = Number(field.value);
  return Number.isNaN(value) || value < field.min || value > field.max;
}

export interface HealthViewProps {
  model: HealthViewModel;
  /** The manual-entry form (today's values), saved by the page. */
  entry: { fields: HealthEntryField[]; saving: boolean; error: string | null; onSave: () => void };
}

const TABS: HealthTab[] = ['heart', 'sleep', 'energy'];
const TAB_ICON: Record<HealthTab, SvgIconComponent> = { heart: FavoriteIcon, sleep: HotelIcon, energy: BatteryChargingFullIcon };
const METRIC_ICON: Record<HealthMetricKey, SvgIconComponent> = {
  hrv: MonitorHeartIcon, rhr: FavoriteIcon, sleepScore: HotelIcon, sleepDuration: HotelIcon, bodyBattery: BatteryChargingFullIcon, stress: SelfImprovementIcon,
};
const TREND_ICON: Record<NonNullable<HealthMetric['trend']>, SvgIconComponent> = { up: TrendingUpIcon, down: TrendingDownIcon, flat: TrendingFlatIcon };

/**
 * The health screen on the analysis chart-panel pattern: title with the recovery verdict, recovery gauge and the wellness
 * list beside one chart panel (30-day series on swipeable tabs), the manual entry collapsed at the end. Props only.
 */
export default function HealthView({ model, entry }: HealthViewProps) {
  const t = healthMessages.useT();
  const [tab, setTab] = useState<HealthTab>('heart');
  const [formOpen, setFormOpen] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  const showForm = () => formRef.current?.scrollIntoView({ block: 'start' });
  const { recovery } = model;
  const active = model.tabs[tab];
  const step = (by: number) => setTab((current) => TABS[Math.min(TABS.length - 1, Math.max(0, TABS.indexOf(current) + by))]!);

  return (
    <Box>
      <Box data-section="header"><PageHeader title={t('title')} description={model.lead} /></Box>

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 5fr) minmax(0, 7fr)' }, alignItems: 'start' }}>
        <Stack spacing={2.5} sx={{ minWidth: 0 }}>
          <Box data-section="recovery">
            <Panel variant="hero">
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 2, sm: 3 }} sx={{ alignItems: { xs: 'center', sm: 'center' } }}>
                <ReadinessGauge value={recovery.score} label={t('recoveryLevel')} emptyLabel={t('recovery.noScoreTitle')} size={210} />
                <Stack spacing={1} sx={{ minWidth: 0, flex: 1 }}>
                  <HeroCallout
                    eyebrow={t('recovery.title')}
                    title={<Box component="span" sx={{ display: 'inline-block', '&::first-letter': { textTransform: 'uppercase' } }}>{recovery.level}</Box>}
                    body={recovery.description}
                    actions={recovery.score == null ? <Button variant="outlined" startIcon={<EditNoteIcon />} onClick={() => { setFormOpen(true); showForm(); }}>{t('form.title')}</Button> : undefined}
                    facts={recovery.alerts.length ? (
                      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
                        {recovery.alerts.map((alert) => <StatusPill key={alert} label={alert} tone="warning" variant="outline" size="sm" />)}
                      </Stack>
                    ) : undefined}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'block', md: 'none' } }}>{t('recovery.pullHint')}</Typography>
                </Stack>
              </Stack>
            </Panel>
          </Box>

          <Box data-section="metrics">
            <Panel title={t('metricsListLabel')} icon={<MonitorHeartIcon />}>
              {model.metrics.length ? (
                <StatusList ariaLabel={t('metricsListLabel')}>
                  {model.metrics.map((row) => {
                    const Icon = METRIC_ICON[row.key];
                    const Trend = row.trend && row.value != null ? TREND_ICON[row.trend] : null;
                    return (
                      <StatusRow key={row.key} icon={<Icon />} label={row.label} description={row.description}>
                        {row.value != null
                          ? <Typography variant="h6" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>{row.value}</Typography>
                          : <EmptyValue label={t('noData')} showLabel />}
                        {Trend ? <Trend fontSize="small" color="action" sx={{ ml: 1 }} /> : null}
                      </StatusRow>
                    );
                  })}
                </StatusList>
              ) : <EmptyValue label={t('noData')} showLabel />}
            </Panel>
          </Box>
        </Stack>

        <Box data-section="charts" sx={{ minWidth: 0 }}>
          <Panel title={t('chartsTabsLabel')} icon={<ShowChartIcon />} iconTone="primary">
            <SegmentedTabs ariaLabel={t('chartsTabsLabel')} value={tab} onChange={(value) => setTab(value as HealthTab)}
              items={TABS.map((key) => {
                const Icon = TAB_ICON[key];
                return { value: key, label: t(`groups.${key}`), icon: <Icon fontSize="small" /> };
              })} />
            <Box sx={{ mt: 2 }}>
              {active.hasData ? (
                <SwipeableContent onSwipeLeft={() => step(1)} onSwipeRight={() => step(-1)}>
                  <Stack spacing={3}>
                    {active.charts.map(({ key, title, ...chart }) => (
                      <Box key={key}>
                        <Typography variant="subtitle2" component="h3" color="text.secondary" sx={{ mb: 1 }}>{title}</Typography>
                        <TrendChart {...chart} xKey="date" ariaLabel={title} height={chart.kind === 'bars' ? 220 : 200} />
                      </Box>
                    ))}
                  </Stack>
                </SwipeableContent>
              ) : <EmptyState title={t('empty.title')} description={t('empty.description')} />}
            </Box>
          </Panel>
        </Box>
      </Box>

      <Box ref={formRef} data-section="entry" sx={{ scrollMarginTop: 80, mt: { xs: 4, md: 5 } }}>
        <Button variant="text" startIcon={<EditNoteIcon />} endIcon={formOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          aria-expanded={formOpen} aria-controls="health-manual-entry" onClick={() => setFormOpen((open) => !open)}>
          {t('form.title')}
        </Button>
        <Typography variant="body2" color="text.secondary" sx={{ ml: 1 }}>{t('form.subtitle')}</Typography>
        {/* scrolled again once unfolded: before that the page ends above the fields */}
        <Collapse in={formOpen} id="health-manual-entry" onEntered={showForm}>
          <Box sx={{ display: 'grid', gap: 1.5, mt: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, maxWidth: 900 }}>
            {entry.fields.map((field) => (
              <TextField key={field.key} label={field.label} size="small" type="number" value={field.value} onChange={(event) => field.onChange(event.target.value)}
                error={outOfRange(field)} helperText={outOfRange(field) ? `${field.min}–${field.max}` : undefined}
                slotProps={{ htmlInput: { min: field.min, max: field.max } }} />
            ))}
            <Button variant="outlined" disabled={entry.saving || entry.fields.some(outOfRange)} onClick={entry.onSave}>
              {entry.saving ? <CircularProgress size={14} /> : t('form.save')}
            </Button>
          </Box>
          {entry.error ? <Alert severity="error" sx={{ mt: 1.5 }}>{entry.error}</Alert> : null}
        </Collapse>
      </Box>
    </Box>
  );
}
