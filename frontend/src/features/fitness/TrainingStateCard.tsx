import PsychologyOutlinedIcon from '@mui/icons-material/PsychologyOutlined';
import { Grid, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { Metric, StatusPill, Widget, type Tone } from '@/ui';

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

function signed(value: number | null | undefined, digits: number, unit = '') {
  if (value == null) return '—';
  return `${new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits, minimumFractionDigits: digits, signDisplay: 'exceptZero' }).format(value)}${unit}`;
}

/** Latest training state with the reasoning signals; renders nothing before the first assessment. */
export default function TrainingStateCard() {
  const t = fitnessMessages.useT();
  const latest = useLatestTrainingState();
  const data = latest.data;
  if (!data) return null;
  const state = toState(data.state);
  const date = data.date ? new Date(`${data.date}T12:00:00Z`).toLocaleDateString(getLocale()) : '';
  return (
    <Widget title={t('state.title')} subtitle={t('state.subtitle')} icon={<PsychologyOutlinedIcon />}
      action={<StatusPill tone={tone(state)} label={t(`state.states.${state}`)} />}>
      <Typography variant="body2" sx={{ mb: 2 }}>{t(`state.advice.${state}`)}</Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 6, sm: 3 }}><Metric label={t('state.signals.cardiac')} value={signed(data.cardiacCostBpm, 1, ' bpm')} /></Grid>
        <Grid size={{ xs: 6, sm: 3 }}><Metric label={t('state.signals.rpe')} value={signed(data.rpeResidual, 1)} /></Grid>
        <Grid size={{ xs: 6, sm: 3 }}><Metric label={t('state.signals.form')} value={signed(data.formPct, 1, '%')} /></Grid>
        <Grid size={{ xs: 6, sm: 3 }}><Metric label={t('state.signals.wellness')} value={signed(data.wellness, 1)} /></Grid>
      </Grid>
      <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 1.5 }}>{t('state.asOf', { date })}</Typography>
    </Widget>
  );
}
