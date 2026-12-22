import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import EventNoteOutlinedIcon from '@mui/icons-material/EventNoteOutlined';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import TrackChangesRoundedIcon from '@mui/icons-material/TrackChangesRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import { Box, Divider, Stack, Typography } from '@mui/material';

import NumberField from '@/components/common/NumberField';
import type { FilterSelectOption } from '@/ui';
import { Delta, ErrorState, FilterSelect, LoadBars, LoadingState, Metric, PageHeader, Panel, PmcChart, ToggleGroup } from '@/ui';

import { planMessages } from './messages';

import type { RangePreset, ScenarioViewModel } from './scenarioModel';
import type { ReactNode } from 'react';

export interface PlanScenarioViewProps {
  /** Null while loading, on error or before a start point is known. */
  model: ScenarioViewModel | null;
  status: 'loading' | 'error' | 'ready';
  onRetry: () => void;
  range: { preset: RangePreset; label: string };
  onPreset: (preset: RangePreset) => void;
  /** The from/to date fields of a custom range. */
  customRange?: ReactNode;
  target: { value: string; options: FilterSelectOption[] };
  onTarget: (value: string) => void;
  /** No CTL/ATL before the range (long break): the typed starting CTL of the browser simulation. */
  noStart: { startCtl: number; onStartCtl: (value: number) => void } | null;
}

const CONCLUSION_ICON = {
  success: <CheckCircleOutlineRoundedIcon color="success" />,
  info: <InfoOutlinedIcon />,
  warning: <WarningAmberRoundedIcon color="warning" />,
} as const;

/** Plan → Load scenario (mockup `plan-scenario.webp`): range and target, final CTL/ATL/TSB, PMC chart, weeks, takeaways. Props only. */
export default function PlanScenarioView({ model, status, onRetry, range, onPreset, customRange, target, onTarget, noStart }: PlanScenarioViewProps) {
  const t = planMessages.useT();
  const presets = (['6w', '3m', 'custom'] as const).map((preset) => ({ value: preset, label: t(`ranges.${preset}`) }));
  return (
    <Stack spacing={3.5}>
      <Box sx={{ display: 'grid', gap: 3, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) auto' } }}>
        <PageHeader variant="ruled" eyebrow={t('pageEyebrow')} title={t('scenarioTitle')} description={t('scenarioLead')} />
        <Stack spacing={1.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5} useFlexGap sx={{ flexWrap: { sm: 'wrap' } }}>
            <Box sx={{ width: { xs: '100%', sm: 340 } }}>
              <FilterSelect label={t('rangeLabel')} ariaLabel={t('rangeLabel')} icon={<EventNoteOutlinedIcon />} value={range.preset} valueLabel={range.label}
                onChange={(value) => onPreset(value as RangePreset)} options={presets} />
            </Box>
            <Box sx={{ width: { xs: '100%', sm: 340 } }}>
              <FilterSelect label={t('targetLabel')} ariaLabel={t('targetLabel')} icon={<FlagOutlinedIcon />} value={target.value}
                onChange={onTarget} options={target.options} />
            </Box>
          </Stack>
          {customRange}
        </Stack>
      </Box>

      {noStart ? (
        <Panel title={t('noStartTitle')} description={t('noStartDescription')} action={(
          <NumberField size="small" label={t('startCtlLabel')} helperText={t('startCtlHelp')} value={noStart.startCtl} min={0} max={200}
            onChange={(value) => { if (value != null) noStart.onStartCtl(value); }} sx={{ width: 220 }} />
        )} />
      ) : null}

      {status === 'loading' ? <LoadingState message={t('loadingScenario')} /> : null}
      {status === 'error' ? <ErrorState message={t('scenarioError')} onRetry={onRetry} /> : null}

      {model ? (
        <>
          <Box sx={{ display: 'grid', gap: 4, alignItems: 'center', gridTemplateColumns: { xs: '1fr', lg: 'auto minmax(0, 1fr)' } }}>
            <Stack direction="row" spacing={{ xs: 2.5, sm: 5 }} divider={<Divider orientation="vertical" flexItem />} sx={{ px: { lg: 6 } }}>
              {model.kpis.map((kpi) => (
                <Metric key={kpi.key} variant="kpi" label={kpi.label} value={kpi.value} badge={<Delta tone={kpi.tone}>{kpi.delta}</Delta>} />
              ))}
            </Stack>
            <Stack direction="row" spacing={2.5} sx={{ alignItems: 'flex-start' }}>
              <TrackChangesRoundedIcon color="primary" fontSize="large" />
              <Box>
                <Typography variant="h3" component="h2">{model.verdict.title}</Typography>
                <Typography variant="body2" sx={{ mt: 0.5, maxWidth: 520 }}>{model.verdict.description}</Typography>
              </Box>
            </Stack>
          </Box>

          <PmcChart points={model.points} marker={model.marker} ariaLabel={model.chartLabel} height={260}
            legend={{ ctl: t('legend.ctl'), atl: t('legend.atl'), form: t('legend.form') }}
            action={<ToggleGroup variant="segmented" ariaLabel={t('rangeLabel')} value={range.preset} onChange={(value) => onPreset(value as RangePreset)} items={presets} />} />

          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))', lg: 'repeat(6, minmax(0, 1fr))' } }}>
            {model.weeks.map((week) => (
              <li key={week.key}>
                <Panel highlight={week.highlight} title={week.title} description={week.range} headingComponent="h3" sx={{ height: '100%' }}>
                  <Box sx={{ px: 1, mt: 1.5 }}><LoadBars bars={week.bars} tone="info" height={32} ariaLabel={week.barsLabel} /></Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', mt: 2 }}>
                    <Metric align="center" size="sm" label={t('ctlShort')} value={week.ctl} />
                    <Metric align="center" size="sm" label={t('atlShort')} value={week.atl} />
                    <Metric align="center" size="sm" label={t('formShort')} value={week.form} tone={week.formTone} />
                  </Box>
                </Panel>
              </li>
            ))}
          </Box>

          <Panel>
            <Box sx={{ display: 'grid', gap: 3, alignItems: 'center', gridTemplateColumns: { xs: '1fr', md: '200px auto minmax(0, 1fr)' }, py: 1 }}>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center', px: 3 }}>
                <TrackChangesRoundedIcon color="primary" />
                <Typography variant="h4" component="h2">{t('conclusionsTitle')}</Typography>
              </Stack>
              <Divider orientation="vertical" flexItem />
              <Stack component="ul" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {model.conclusions.map((conclusion) => (
                  <Stack component="li" key={conclusion.text} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                    {CONCLUSION_ICON[conclusion.tone]}
                    <Typography variant="body2">{conclusion.text}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>
          </Panel>
        </>
      ) : null}
    </Stack>
  );
}
