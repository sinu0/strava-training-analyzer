import ViewWeekOutlinedIcon from '@mui/icons-material/ViewWeekOutlined';
import { Box, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { StatusPill, Widget } from '@/ui';

import { fitnessMessages } from './messages';
import { useTrainingBlocks } from './useFitness';

const FEATURES = ['cyclingHoursPerWeek', 'tssPerWeek', 'strengthSessionsPerWeek', 'meanIntensityFactor'] as const;
type Feature = (typeof FEATURES)[number];

function format(value: number | null | undefined, digits = 1, sign = false) {
  if (value == null) return '—';
  return new Intl.NumberFormat(getLocale(), {
    maximumFractionDigits: digits, minimumFractionDigits: digits, signDisplay: sign ? 'exceptZero' : 'auto',
  }).format(value);
}

/** Six-week blocks with load and fitness change, plus rank associations once there are enough blocks. */
export default function TrainingBlocksCard() {
  const t = fitnessMessages.useT();
  const blocks = useTrainingBlocks();
  const data = blocks.data;
  if (!data || (data.blocks ?? []).length === 0) return null;
  const locale = getLocale();
  const day = (value?: string) => (value ? new Date(`${value}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: '2-digit' }) : '');
  const associations = data.associations ?? [];
  const measured = associations[0]?.blocks ?? 0;
  return (
    <Widget title={t('blocks.title')} subtitle={t('blocks.subtitle')} icon={<ViewWeekOutlinedIcon />}>
      <Box tabIndex={0} role="region" aria-label={t('blocks.title')} sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{t('blocks.columns.period')}</TableCell>
              <TableCell align="right">{t('blocks.columns.hours')}</TableCell>
              <TableCell align="right">{t('blocks.columns.tss')}</TableCell>
              <TableCell align="right">{t('blocks.columns.gym')}</TableCell>
              <TableCell align="right">{t('blocks.columns.intensity')}</TableCell>
              <TableCell align="right">{t('blocks.columns.change')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(data.blocks ?? []).map(block => (
              <TableRow key={block.from}>
                <TableCell>{day(block.from)} – {day(block.to)}</TableCell>
                <TableCell align="right">{format(block.cyclingHoursPerWeek)}</TableCell>
                <TableCell align="right">{format(block.tssPerWeek, 0)}</TableCell>
                <TableCell align="right">{format(block.strengthSessionsPerWeek)}</TableCell>
                <TableCell align="right">{format(block.meanIntensityFactor, 2)}</TableCell>
                <TableCell align="right">{block.powerAt80Change == null ? '—' : `${format(block.powerAt80Change, 1, true)} W`}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <Typography variant="subtitle2" sx={{ mt: 2 }}>{t('blocks.associations')}</Typography>
      {associations.every(association => association.rho == null) ? (
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
          {t('blocks.notEnough', { blocks: measured, min: data.minBlocks ?? 6 })}
        </Typography>
      ) : (
        <Stack direction="row" spacing={0.75} sx={{ mt: 0.75, flexWrap: 'wrap', rowGap: 0.75 }}>
          {associations.filter(association => association.rho != null).map(association => {
            const feature = FEATURES.find(value => value === association.feature) as Feature | undefined;
            return (
              <StatusPill key={association.feature} size="sm"
                label={`${feature ? t(`blocks.features.${feature}`) : association.feature}: ρ ${format(association.rho, 2, true)} (${format(association.ciLow, 2)}…${format(association.ciHigh, 2)})`} />
            );
          })}
        </Stack>
      )}
    </Widget>
  );
}
