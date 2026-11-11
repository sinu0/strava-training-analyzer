import { Box, Stack, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { EmptyValue, Metric, StatusPill, useTokens, type Tone } from '@/ui';

import { fitnessMessages } from './messages';
import { useLatestTrainingState } from './useFitness';

const STATES = ['POSITIVE_ADAPTATION', 'OVERREACHING_SUSPECTED', 'ACUTE_FATIGUE', 'LOWER_HR_UNCONFIRMED', 'NEUTRAL', 'UNKNOWN'] as const;
type State = (typeof STATES)[number];

function toState(value?: string): State {
  return STATES.find(state => state === value) ?? 'UNKNOWN';
}

function tone(state: State): Tone {
  switch (state) {
    case 'POSITIVE_ADAPTATION': return 'success';
    case 'OVERREACHING_SUSPECTED': return 'error';
    case 'ACUTE_FATIGUE': return 'warning';
    case 'LOWER_HR_UNCONFIRMED': return 'info';
    default: return 'neutral';
  }
}

function signed(value: number, digits: number, unit = '') {
  return `${new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits, minimumFractionDigits: digits, signDisplay: 'exceptZero' }).format(value)}${unit}`;
}

/**
 * Latest training state as a flat band: display title + state pill, the advice as the verdict line,
 * then the four signals. Renders nothing before the first assessment.
 */
export default function TrainingStateCard() {
  const t = fitnessMessages.useT();
  const tokens = useTokens();
  const latest = useLatestTrainingState();
  const data = latest.data;
  if (!data) return null;
  const state = toState(data.state);
  const date = data.date ? new Date(`${data.date}T12:00:00Z`).toLocaleDateString(getLocale()) : '';
  const signal = (value: number | null | undefined, digits: number, unit = '') =>
    (value == null ? <EmptyValue label={t('panel.noValue')} /> : signed(value, digits, unit));
  return (
    <Box component="section" aria-label={t('state.title')} sx={{ minWidth: 0 }}>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography component="h2" variant="h5" sx={tokens.type.display}>{t('state.title')}</Typography>
        <StatusPill variant="outline" tone={tone(state)} label={t(`state.states.${state}`)} />
      </Stack>
      <Typography variant="body1" sx={{ mt: 0.75, maxWidth: 760 }}>{t(`state.advice.${state}`)}</Typography>
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', columnGap: 4, rowGap: 2, mt: 2 }}>
        <Metric variant="stat" size="md" label={t('state.signals.cardiac')} value={signal(data.cardiacCostBpm, 1, ' bpm')} />
        <Metric variant="stat" size="md" label={t('state.signals.rpe')} value={signal(data.rpeResidual, 1)} />
        <Metric variant="stat" size="md" label={t('state.signals.form')} value={signal(data.formPct, 1, '%')} />
        <Metric variant="stat" size="md" label={t('state.signals.wellness')} value={signal(data.wellness, 1)} />
      </Stack>
      <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 1.5 }}>
        {t('state.asOf', { date })} · {t('state.subtitle')}
      </Typography>
    </Box>
  );
}
