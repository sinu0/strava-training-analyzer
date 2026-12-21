import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import { Box, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { EmptyValue, Metric, Panel, StatusList, StatusPill, StatusRow } from '@/ui';
import { localDate } from '@/utils/localDate';

import { fitnessMessages } from './messages';
import { useForecast } from './useFitness';

const NAMES = ['busso', 'banister', 'lightgbm', 'gru', 'mean', 'persistence'] as const;
type Name = (typeof NAMES)[number];

function format(value: number, digits = 1, sign = false) {
  return new Intl.NumberFormat(getLocale(), {
    maximumFractionDigits: digits, minimumFractionDigits: digits, signDisplay: sign ? 'exceptZero' : 'auto',
  }).format(value);
}

/** Load-based forecast: the next value only when a model clearly wins, then every model's error as a list. */
export default function ForecastCard() {
  const t = fitnessMessages.useT();
  const forecast = useForecast();
  const data = forecast.data;
  if (!data) return null;
  const date = data.nextDate ? new Date(`${data.nextDate}T12:00:00Z`).toLocaleDateString(getLocale()) : '';
  const stale = Boolean(data.nextDate) && data.nextDate! < localDate();
  return (
    <Panel title={t('forecast.title')} icon={<TimelineOutlinedIcon />}>
      {stale ? (
        <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>{t('forecast.stale', { date })}</Typography>
      ) : data.trusted && data.nextValue != null ? (
        <Box sx={{ mb: 2 }}>
          <Metric variant="stat" size="md" label={t('forecast.nextHint')} value={t('forecast.next', { date, value: format(data.nextValue, 1, true) })} />
        </Box>
      ) : (
        <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>{t('forecast.notTrusted')}</Typography>
      )}
      <Typography color="text.secondary" variant="subtitle2" component="h3">{t('forecast.mae')}</Typography>
      <StatusList ariaLabel={t('forecast.mae')}>
        {(data.algorithms ?? []).map(algorithm => {
          const name = NAMES.find(value => value === algorithm.name) as Name | undefined;
          return (
            <StatusRow key={algorithm.name} label={name ? t(`forecast.algorithms.${name}`) : algorithm.name}>
              {algorithm.name === data.champion ? <StatusPill size="sm" variant="outline" tone="success" label={t('forecast.champion')} /> : null}
              <Typography variant="body2" component="span" sx={{ ml: 1.5, fontVariantNumeric: 'tabular-nums' }}>
                {algorithm.mae == null ? <EmptyValue label={t('panel.noValue')} /> : `${format(algorithm.mae, 2)} bpm`}
              </Typography>
            </StatusRow>
          );
        })}
      </StatusList>
      <Typography color="text.secondary" variant="caption" sx={{ display: 'block', mt: 1.5 }}>{t('forecast.subtitle')}</Typography>
    </Panel>
  );
}
