import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import { Box, Stack, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { Metric, StatusPill, Widget } from '@/ui';

import { fitnessMessages } from './messages';
import { useForecast } from './useFitness';

const NAMES = ['busso', 'banister', 'lightgbm', 'gru', 'mean', 'persistence'] as const;
type Name = (typeof NAMES)[number];

function format(value: number | null | undefined, digits = 1, sign = false) {
  if (value == null) return '—';
  return new Intl.NumberFormat(getLocale(), {
    maximumFractionDigits: digits, minimumFractionDigits: digits, signDisplay: sign ? 'exceptZero' : 'auto',
  }).format(value);
}

/** Load-based forecast with its honest comparison against baselines. */
export default function ForecastCard() {
  const t = fitnessMessages.useT();
  const forecast = useForecast();
  const data = forecast.data;
  if (!data) return null;
  const date = data.nextDate ? new Date(`${data.nextDate}T12:00:00Z`).toLocaleDateString(getLocale()) : '';
  return (
    <Widget title={t('forecast.title')} subtitle={t('forecast.subtitle')} icon={<TimelineOutlinedIcon />}>
      {data.trusted && data.nextValue != null ? (
        <Box sx={{ mb: 2 }}>
          <Metric label={t('forecast.title')} value={t('forecast.next', { date, value: format(data.nextValue, 1, true) })} tone="primary" />
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('forecast.nextHint')}</Typography>
        </Box>
      ) : (
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>{t('forecast.notTrusted')}</Typography>
      )}
      <Typography variant="subtitle2">{t('forecast.mae')}</Typography>
      <Stack direction="row" spacing={0.75} sx={{ mt: 0.75, flexWrap: 'wrap', rowGap: 0.75 }}>
        {(data.algorithms ?? []).map(algorithm => {
          const name = NAMES.find(value => value === algorithm.name) as Name | undefined;
          return (
            <StatusPill key={algorithm.name} size="sm" tone={algorithm.name === data.champion ? 'success' : 'neutral'}
              label={`${name ? t(`forecast.algorithms.${name}`) : algorithm.name}: ${format(algorithm.mae, 2)} bpm`} />
          );
        })}
      </Stack>
    </Widget>
  );
}
