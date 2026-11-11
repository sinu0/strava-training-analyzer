import { Box, Stack, Typography } from '@mui/material';

import { fitnessMessages } from '@/features/fitness/messages';
import { useLatestTrainingState } from '@/features/fitness/useFitness';
import { useWeeklySummaries } from '@/hooks/useAnalytics';
import { getLocale } from '@/i18n';
import { EmptyValue, Metric, ProfileBand, StatusPill, useTokens, type Tone } from '@/ui';

import { todayMessages } from './messages';

const WEEKS = 8;
const STATES = ['POSITIVE_ADAPTATION', 'OVERREACHING_SUSPECTED', 'ACUTE_FATIGUE', 'LOWER_HR_UNCONFIRMED', 'NEUTRAL', 'UNKNOWN'] as const;
type State = (typeof STATES)[number];

const TONE: Partial<Record<State, Tone>> = {
  POSITIVE_ADAPTATION: 'success', OVERREACHING_SUSPECTED: 'error', ACUTE_FATIGUE: 'warning', LOWER_HR_UNCONFIRMED: 'info',
};

function signed(value: number | null | undefined, digits: number) {
  if (value == null) return null;
  return new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits, minimumFractionDigits: digits, signDisplay: 'exceptZero' }).format(value);
}

/**
 * Training state as one band of the Today axis: heading + advice, the four signals as compact numbers,
 * the state pill, and the weekly load of the last 8 weeks as a `ProfileBand`. Renders nothing before the first assessment.
 */
export default function TodayTrainingState() {
  const t = todayMessages.useT();
  const f = fitnessMessages.useT();
  const tokens = useTokens();
  const latest = useLatestTrainingState();
  const weekly = useWeeklySummaries(WEEKS);
  const data = latest.data;
  if (!data) return null;
  const state = STATES.find(item => item === data.state) ?? 'UNKNOWN';
  const date = data.date ? new Date(`${data.date}T12:00:00Z`).toLocaleDateString(getLocale()) : null;
  const load = [...(weekly.data ?? [])].sort((a, b) => a.weekStart.localeCompare(b.weekStart)).map(week => Math.round(week.totalTss));
  const noValue = <EmptyValue label={t('trainingState.noValue')} />;
  const signals = [
    { id: 'cardiac', value: signed(data.cardiacCostBpm, 1), unit: 'bpm', hint: date ? f('state.asOf', { date }) : undefined },
    { id: 'rpe', value: signed(data.rpeResidual, 1) },
    { id: 'form', value: signed(data.formPct, 1), unit: '%' },
    { id: 'wellness', value: signed(data.wellness, 1) },
  ] as const;

  return (
    <Box component="section" aria-label={f('state.title')}>
      <Stack direction={{ xs: 'column', md: 'row' }} useFlexGap sx={{ gap: { xs: 2, md: 4 }, alignItems: { md: 'center' } }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h2" variant="h5" sx={tokens.type.display}>{f('state.title')}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{f(`state.advice.${state}`)}</Typography>
        </Box>
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: { xs: 2.5, md: 4 }, alignItems: 'center' }}>
          {signals.map(signal => (
            <Metric key={signal.id} variant="stat" label={f(`state.signals.${signal.id}`)}
              value={signal.value ?? noValue} unit={signal.value != null && 'unit' in signal ? signal.unit : undefined}
              hint={'hint' in signal ? signal.hint : undefined} />
          ))}
          <StatusPill variant="outline" tone={TONE[state]} label={f(`state.states.${state}`)} />
        </Stack>
      </Stack>
      {load.length > 1 ? (
        <ProfileBand values={load} height={64}
          ariaLabel={t('trainingState.weeklyLoad', { count: load.length, from: load[0] ?? 0, to: load[load.length - 1] ?? 0 })} />
      ) : null}
    </Box>
  );
}
