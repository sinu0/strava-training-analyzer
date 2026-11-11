import { Box, Stack, TextField, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import PolishDateField from '@/components/common/PolishDateField';
import { useCalendarView } from '@/hooks/useTrainingPlan';
import { getLocale } from '@/i18n';
import { ErrorState, LoadingState, StatusList, StatusRow, Surface, useTokens } from '@/ui';
import { getChartVisuals } from '@/utils/chartStyles';
import { PMC_COLORS } from '@/utils/colors';

import KeyNumber from './KeyNumber';
import { planMessages } from './messages';
import { plannedTss, scenarioVerdict, scenarioWeeks, simulateLoad } from './planMath';
import { useLoadScenario, type LoadScenario } from './useLoadScenario';

const fmt = (value: number) => value.toLocaleString(getLocale(), { maximumFractionDigits: 0 });
const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${fmt(Math.abs(value))}`;
const shortDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' });

interface PlanScenarioProps {
  from: string;
  to: string;
  onRangeChange: (key: 'from' | 'to', value: string) => void;
}

/** Plan → Load scenario: range, verdict + final CTL/ATL/TSB, chart, week by week, assumptions; from zero when there is no start point. */
export default function PlanScenario({ from, to, onRangeChange }: PlanScenarioProps) {
  const t = planMessages.useT();
  const scenario = useLoadScenario(from, to, true);
  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
        <Box sx={{ flex: 1 }}>
          <Typography component="h2" variant="h6">{t('rangeLabel')}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('scenarioUrlHint')}</Typography>
        </Box>
        <PolishDateField size="small" label={t('fromLabel')} value={from} onChange={value => onRangeChange('from', value)} slotProps={{ inputLabel: { shrink: true } }} />
        <PolishDateField size="small" label={t('toLabel')} value={to} onChange={value => onRangeChange('to', value)} slotProps={{ inputLabel: { shrink: true } }} />
      </Stack>
      {scenario.isLoading ? <LoadingState message={t('loadingScenario')} /> : null}
      {scenario.isError ? <ErrorState message={t('scenarioError')} onRetry={() => void scenario.refetch()} /> : null}
      {scenario.data?.availability === 'UNKNOWN' ? <EstimatedScenario from={from} to={to} /> : null}
      {scenario.data?.availability === 'AVAILABLE' ? <ScenarioResult scenario={scenario.data} /> : null}
    </Stack>
  );
}

/** No CTL/ATL before `from` (long break): simulate the same plan from a start the user picks, default zero. */
function EstimatedScenario({ from, to }: { from: string; to: string }) {
  const t = planMessages.useT();
  const [startCtl, setStartCtl] = useState(0);
  const calendar = useCalendarView(from, to);
  const scenario = useMemo<LoadScenario | null>(() => {
    if (!calendar.data) return null;
    const tss = new Map(calendar.data.map(day => [day.date, plannedTss(day)]));
    return {
      from, to, availability: 'AVAILABLE',
      assumptions: [t('estimatedAssumptions.start', { ctl: startCtl }), t('estimatedAssumptions.model'), t('estimatedAssumptions.rest')],
      points: simulateLoad(from, to, { ctl: startCtl, atl: startCtl }, tss),
    };
  }, [calendar.data, from, to, startCtl, t]);

  return (
    <Stack spacing={3}>
      <Surface padding="sm" component="section" aria-label={t('noStartTitle')}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: { md: 'center' }, px: 1 }}>
          <Box sx={{ flex: 1 }}>
            <Typography component="h3" variant="h6">{t('noStartTitle')}</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('noStartDescription')}</Typography>
          </Box>
          <TextField size="small" type="number" label={t('startCtlLabel')} helperText={t('startCtlHelp')} value={startCtl}
            onChange={event => setStartCtl(Math.min(200, Math.max(0, Number(event.target.value) || 0)))}
            slotProps={{ htmlInput: { min: 0, max: 200, step: 1 } }} sx={{ width: { md: 220 } }} />
        </Stack>
      </Surface>
      {calendar.isLoading ? <LoadingState message={t('loadingScenario')} /> : null}
      {calendar.isError ? <ErrorState message={t('scenarioError')} onRetry={() => void calendar.refetch()} /> : null}
      {scenario ? <ScenarioResult scenario={scenario} startCtl={startCtl} /> : null}
    </Stack>
  );
}

function ScenarioResult({ scenario, startCtl }: { scenario: LoadScenario; startCtl?: number }) {
  const t = planMessages.useT();
  const theme = useTheme();
  const tokens = useTokens();
  const chart = getChartVisuals(theme);
  const { points } = scenario;
  const first = points[0];
  const last = points[points.length - 1];
  const start = { ctl: startCtl ?? first?.ctl ?? 0, atl: startCtl ?? first?.atl ?? 0, form: startCtl == null ? first?.form ?? 0 : 0 };
  const weeks = scenarioWeeks(points);
  if (!last) return null;

  return (
    <Stack spacing={3}>
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1.2fr)' }, alignItems: 'center' }}>
        <Box>
          <Typography component="h2" variant="h2" sx={tokens.type.display}>{t(`verdict.${scenarioVerdict(points, start.ctl)}`)}</Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary', mt: 1 }}>
            {t('verdictDescription', { fromCtl: fmt(start.ctl), toCtl: fmt(last.ctl), form: signed(last.form) })}
          </Typography>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
          <KeyNumber label={t('ctlLabel')} value={fmt(last.ctl)} hint={t('deltaHint', { delta: signed(last.ctl - start.ctl) })} />
          <KeyNumber label={t('atlLabel')} value={fmt(last.atl)} hint={t('deltaHint', { delta: signed(last.atl - start.atl) })} />
          <KeyNumber label={t('formLabel')} value={signed(last.form)} hint={t('deltaHint', { delta: signed(last.form - start.form) })} />
        </Box>
      </Box>

      <Box role="img" sx={{ height: { xs: 280, md: 380 } }}
        aria-label={`${t('chartAriaLabelBase', { from: scenario.from, to: scenario.to })}${t('chartAriaLabelValues', { ctl: last.ctl.toFixed(1), atl: last.atl.toFixed(1), form: last.form.toFixed(1) })}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid {...chart.grid} />
            <XAxis dataKey="date" tickFormatter={shortDate} {...chart.axis} />
            <YAxis {...chart.axis} />
            <Tooltip {...chart.tooltip} />
            <Legend {...chart.legend} />
            <ReferenceLine y={0} stroke={tokens.surfaceStrongBorder} />
            <Line type="monotone" dataKey="ctl" name={t('ctlLegend')} stroke={PMC_COLORS.CTL} dot={false} strokeWidth={2.5} />
            <Line type="monotone" dataKey="atl" name={t('atlLegend')} stroke={PMC_COLORS.ATL} dot={false} strokeWidth={2.5} />
            <Line type="monotone" dataKey="form" name={t('formLegend')} stroke={PMC_COLORS.TSB} dot={false} strokeWidth={2.25} strokeDasharray="5 4" />
          </LineChart>
        </ResponsiveContainer>
      </Box>

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.3fr) minmax(0, 1fr)' } }}>
        <Surface padding="sm" component="section" aria-label={t('weeksTitle')}>
          <Typography component="h3" variant="h6" sx={{ px: 1 }}>{t('weeksTitle')}</Typography>
          <StatusList>
            {weeks.map((week, index) => (
              <StatusRow key={week.from} label={`${t('weekRow', { index: index + 1 })} · ${shortDate(week.from)}–${shortDate(week.to)}`} description={t('weekTss', { tss: week.tss })}>
                <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>
                  {t('weekValues', { ctl: fmt(week.ctl), atl: fmt(week.atl), form: signed(week.form) })}
                </Typography>
              </StatusRow>
            ))}
          </StatusList>
        </Surface>
        <Surface padding="sm" component="section" aria-label={t('assumptionsTitle')}>
          <Typography component="h3" variant="h6" sx={{ px: 1 }}>{t('assumptionsTitle')}</Typography>
          <StatusList>
            {scenario.assumptions.map(assumption => <StatusRow key={assumption} label={<Typography component="span" variant="body2">{assumption}</Typography>} />)}
          </StatusList>
        </Surface>
      </Box>
    </Stack>
  );
}
