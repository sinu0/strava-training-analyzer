import ViewWeekOutlinedIcon from '@mui/icons-material/ViewWeekOutlined';
import { Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { EmptyValue, Panel, StatusList, StatusPill, StatusRow } from '@/ui';

import { fitnessMessages } from './messages';
import { useTrainingBlocks } from './useFitness';

const FEATURES = ['cyclingHoursPerWeek', 'tssPerWeek', 'strengthSessionsPerWeek', 'meanIntensityFactor'] as const;
type Feature = (typeof FEATURES)[number];

function format(value: number | null | undefined, digits = 1, sign = false) {
  if (value == null) return '–';
  return new Intl.NumberFormat(getLocale(), {
    maximumFractionDigits: digits, minimumFractionDigits: digits, signDisplay: sign ? 'exceptZero' : 'auto',
  }).format(value);
}

// docs/FORM_MONITORING_SCIENCE.md (Hopkins 2000; Lamberts 2011 typical error 1.3-4.4%): ~2% of ~200 W power at 80% HRmax.
const MIN_MEANINGFUL_CHANGE_W = 4;

/** Six-week blocks as a list (load → fitness change), plus rank associations once there are enough blocks. */
export default function TrainingBlocksCard() {
  const t = fitnessMessages.useT();
  const blocks = useTrainingBlocks();
  const data = blocks.data;
  if (!data || (data.blocks ?? []).length === 0) return null;
  const locale = getLocale();
  const day = (value?: string) => (value ? new Date(`${value}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: '2-digit' }) : '');
  const associations = data.associations ?? [];
  const measured = associations[0]?.blocks ?? 0;
  const ranked = associations.filter(association => association.rho != null);
  return (
    <Panel title={t('blocks.title')} description={t('blocks.subtitle')} icon={<ViewWeekOutlinedIcon />}>
      <StatusList ariaLabel={t('blocks.title')}>
        {(data.blocks ?? []).map(block => (
          <StatusRow key={block.from} label={`${day(block.from)} – ${day(block.to)}`}
            description={t('blocks.row', {
              hours: format(block.cyclingHoursPerWeek), tss: format(block.tssPerWeek, 0),
              gym: format(block.strengthSessionsPerWeek), intensity: format(block.meanIntensityFactor, 2),
            })}>
            {block.powerAt80Change == null
              ? <EmptyValue label={t('blocks.noChange')} />
              : <StatusPill size="sm" variant="outline" tone={block.powerAt80Change > MIN_MEANINGFUL_CHANGE_W ? 'success' : 'neutral'} label={`${format(block.powerAt80Change, 1, true)} W`} />}
          </StatusRow>
        ))}
      </StatusList>
      <Typography color="text.secondary" variant="subtitle2" component="h3" sx={{ mt: 2.5 }}>{t('blocks.associations')}</Typography>
      {ranked.length === 0 ? (
        <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
          {t('blocks.notEnough', { blocks: measured, min: data.minBlocks ?? 6 })}
        </Typography>
      ) : (
        <StatusList ariaLabel={t('blocks.associations')}>
          {ranked.map(association => {
            const feature = FEATURES.find(value => value === association.feature) as Feature | undefined;
            return (
              <StatusRow key={association.feature} label={feature ? t(`blocks.features.${feature}`) : association.feature}
                description={t('blocks.ci', { low: format(association.ciLow, 2), high: format(association.ciHigh, 2) })}>
                <Typography variant="body2" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>ρ {format(association.rho, 2, true)}</Typography>
              </StatusRow>
            );
          })}
        </StatusList>
      )}
    </Panel>
  );
}
