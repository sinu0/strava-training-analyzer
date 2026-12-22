import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import { Box, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { EmptyValue, Panel, StatusList, StatusPill, StatusRow, type Tone } from '@/ui';

import { formMessages } from './messages';

import type { FormValidation } from './types';

function formatR(value: number) {
  return new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function tone(value: number, good: number): Tone {
  return value >= good ? 'success' : 'neutral';
}

/** Validity diagnostics of the latest run: is the day-form index a real, persistent state? */
export default function FormValidationCard({ validation }: { validation: FormValidation }) {
  const t = formMessages.useT();
  const shortGap = validation.persistence?.find(item => item.gapFromDays === 0);
  const classes = validation.dayClasses ?? {};
  const checks = [
    { key: 'splitHalf', label: t('validation.splitHalf'), hint: t('validation.splitHalfHint'), value: validation.splitHalf?.spearmanBrown, good: 0.8 },
    { key: 'persistence', label: t('validation.persistence'), hint: t('validation.persistenceHint'), value: shortGap?.correlation, good: 0.2 },
    { key: 'speedPower', label: t('validation.speedPower'), hint: t('validation.speedPowerHint'), value: validation.speedPowerAgreement?.correlation, good: 0.5 },
    { key: 'tsb', label: t('validation.tsb'), hint: t('validation.tsbHint'), value: validation.tsb?.correlation, good: 0.1 },
  ];
  return (
    <Panel title={t('validation.title')} description={t('validation.subtitle')} icon={<FactCheckOutlinedIcon />}>
      <Box sx={{ display: 'grid', gap: { xs: 2, md: 3 }, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 7fr) minmax(0, 5fr)' } }}>
        <Box>
          <StatusList ariaLabel={t('validation.title')}>
            {checks.map(check => (
              <StatusRow key={check.key} label={check.label} description={check.hint}>
                {check.value == null
                  ? <EmptyValue label={t('validation.noValueLabel')} />
                  : <StatusPill size="sm" variant="outline" tone={tone(check.value, check.good)} label={formatR(check.value)} />}
              </StatusRow>
            ))}
          </StatusList>
        </Box>
        <Box>
          <Typography color="text.secondary" variant="subtitle2" component="h3" sx={{ mt: 1 }}>{t('validation.restDays')}</Typography>
          <StatusList ariaLabel={t('validation.restDays')}>
            {(validation.restDays ?? []).map(rest => (
              <StatusRow key={rest.fromDays}
                label={(rest.toDays ?? 0) > 60
                  ? t('validation.restLabelOpen', { from: rest.fromDays ?? 0 })
                  : t(rest.fromDays === rest.toDays ? 'validation.restLabelOne' : 'validation.restLabel', { from: rest.fromDays ?? 0, to: rest.toDays ?? 0 })}
                description={`n=${rest.days ?? 0}`}>
                <Typography variant="body2" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {rest.meanDeviationPct == null
                    ? <EmptyValue label={t('validation.noValueLabel')} />
                    : `${rest.meanDeviationPct > 0 ? '+' : ''}${formatR(rest.meanDeviationPct)}%`}
                </Typography>
              </StatusRow>
            ))}
          </StatusList>
        </Box>
      </Box>
      <Box sx={{ mt: 2 }}>
        <Typography color="text.secondary" variant="caption">
          {t('validation.classes', {
            good: classes.GOOD ?? 0, normal: classes.NORMAL ?? 0, bad: classes.BAD ?? 0, unknown: classes.UNKNOWN ?? 0,
          })}
        </Typography>
      </Box>
    </Panel>
  );
}
