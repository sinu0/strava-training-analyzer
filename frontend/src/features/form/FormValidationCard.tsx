import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import { Box, Grid, Stack, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { Metric, StatusPill, Widget, type Tone } from '@/ui';

import { formMessages } from './messages';

import type { FormValidation } from './types';

function formatR(value?: number | null) {
  return value == null ? '—' : new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function tone(value: number | null | undefined, good: number, weak: number): Tone {
  if (value == null) return 'neutral';
  if (value >= good) return 'success';
  return value >= weak ? 'warning' : 'error';
}

/** Validity diagnostics of the latest run: is the day-form index a real, persistent state? */
export default function FormValidationCard({ validation }: { validation: FormValidation }) {
  const t = formMessages.useT();
  const shortGap = validation.persistence?.find(item => item.gapFromDays === 0);
  const classes = validation.dayClasses ?? {};
  return (
    <Widget title={t('validation.title')} subtitle={t('validation.subtitle')} icon={<FactCheckOutlinedIcon />}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 6, md: 3 }}>
          <Metric label={t('validation.splitHalf')} value={formatR(validation.splitHalf?.spearmanBrown)}
            hint={t('validation.splitHalfHint')} tone={tone(validation.splitHalf?.spearmanBrown, 0.8, 0.5)} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Metric label={t('validation.persistence')} value={formatR(shortGap?.correlation)}
            hint={t('validation.persistenceHint')} tone={tone(shortGap?.correlation, 0.2, 0.05)} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Metric label={t('validation.speedPower')} value={formatR(validation.speedPowerAgreement?.correlation)}
            hint={t('validation.speedPowerHint')} tone={tone(validation.speedPowerAgreement?.correlation, 0.5, 0.2)} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Metric label={t('validation.tsb')} value={formatR(validation.tsb?.correlation)}
            hint={t('validation.tsbHint')} tone={tone(validation.tsb?.correlation, 0.1, 0)} />
        </Grid>
      </Grid>
      <Box sx={{ mt: 2 }}>
        <Typography variant="subtitle2">{t('validation.restDays')}</Typography>
        <Stack direction="row" spacing={0.75} sx={{ mt: 0.75, flexWrap: 'wrap', rowGap: 0.75 }}>
          {(validation.restDays ?? []).map(rest => (
            <StatusPill key={rest.fromDays} size="sm" label={`${(rest.toDays ?? 0) > 60
              ? t('validation.restLabelOpen', { from: rest.fromDays ?? 0 })
              : t('validation.restLabel', { from: rest.fromDays ?? 0, to: rest.toDays ?? 0 })}: ${rest.meanDeviationPct == null
              ? t('validation.noValue')
              : `${rest.meanDeviationPct > 0 ? '+' : ''}${formatR(rest.meanDeviationPct)}%`} (n=${rest.days ?? 0})`} />
          ))}
        </Stack>
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary', mt: 2 }}>
        {t('validation.classes', {
          good: classes.GOOD ?? 0, normal: classes.NORMAL ?? 0, bad: classes.BAD ?? 0, unknown: classes.UNKNOWN ?? 0,
        })}
      </Typography>
    </Widget>
  );
}
