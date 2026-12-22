import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import CompareArrowsRoundedIcon from '@mui/icons-material/CompareArrowsRounded';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import ShowChartRoundedIcon from '@mui/icons-material/ShowChartRounded';
import { Box, Button, Checkbox, Link, Radio, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

import { DataTable, EmptyState, EmptyValue, KeyNumbersBand, PageHeader, Panel, PhoneOnly, RankTrophy, StatusPill } from '@/ui';

import { segmentsMessages } from './messages';

import type { SegmentDetailModel } from './segmentDetailModel';
import type { ReactNode } from 'react';

export interface SegmentDetailViewProps {
  model: SegmentDetailModel;
  backLabel: string;
  onBack: () => void;
  /** Segment map (fills its box); null without a route polyline. */
  map: ReactNode | null;
  /** Elapsed-time progress chart; shown only when `model.hasProgress`. */
  progress: ReactNode;
  /** Comparison body: loading, error or the comparison visual. */
  comparison: ReactNode;
  selected: string[];
  reference?: string;
  onToggle: (effortId: string) => void;
  onReference: (effortId: string) => void;
}

const GAP = 2;

/**
 * Segment detail on the ride detail pattern: header with the back action, key numbers band, map + time progress,
 * the effort comparison and the table of own efforts (tick up to three, one reference). Props only — `SegmentDetailPage` maps the hooks.
 */
export default function SegmentDetailView({
  model, backLabel, onBack, map, progress, comparison, selected, reference, onToggle, onReference,
}: SegmentDetailViewProps) {
  const t = segmentsMessages.useT();
  const noData = <EmptyValue label={t('detail.noValue')} />;
  const showProgress = model.hasProgress;

  return (
    <Stack spacing={GAP}>
      <PageHeader
        icon={<FlagOutlinedIcon />}
        title={model.title}
        description={model.subtitle}
        actions={<Button variant="outlined" startIcon={<ArrowBackRoundedIcon />} onClick={onBack}>{backLabel}</Button>}
      />
      {model.partialRecords ? <Typography variant="body2">{t('detail.backfillWarning')}</Typography> : null}
      <KeyNumbersBand ariaLabel={t('detail.keyNumbers')} items={model.keyNumbers.map((k) => ({
        key: k.key, label: k.label, value: k.value ?? noData, tone: k.primary && k.value ? 'primary' : undefined,
      }))} />
      {map || showProgress ? (
        <Box sx={{ display: 'grid', gap: GAP, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: map && showProgress ? 'minmax(0, 7fr) minmax(0, 5fr)' : 'minmax(0, 1fr)' } }}>
          {map ? <Panel sx={{ p: 0, overflow: 'hidden' }}><Box sx={{ height: 280 }}>{map}</Box></Panel> : null}
          {showProgress ? (
            <Panel title={t('detail.progressTitle')} description={t('detail.progressSubtitle')} icon={<ShowChartRoundedIcon />} iconTone="primary">
              {progress}
            </Panel>
          ) : null}
        </Box>
      ) : null}
      <Panel title={t('detail.comparisonTitle')} description={t('detail.comparisonHint')} icon={<CompareArrowsRoundedIcon />} iconTone="primary"
        action={<StatusPill size="sm" variant="outline" label={`${selected.length}/3`} />}>
        {comparison}
      </Panel>
      <Panel title={t('detail.historyTitle')} icon={<HistoryRoundedIcon />} iconTone="primary">
        {model.efforts.length === 0 ? <EmptyState title={t('detail.emptyEfforts')} /> : (
          <DataTable ariaLabel={t('detail.historyTitle')} columns={[
            { key: 'compare', label: t('detail.compareLabel') }, { key: 'reference', label: t('detail.referenceLabel') },
            { key: 'date', label: t('detail.columns.date') }, { key: 'time', label: t('detail.columns.time'), strong: true, hideOnPhone: true },
            { key: 'power', label: t('detail.columns.power'), hideOnPhone: true }, { key: 'hr', label: t('detail.columns.hr'), hideOnPhone: true },
            { key: 'cadence', label: t('detail.columns.cadence'), hideOnPhone: true }, { key: 'activity', label: t('detail.columns.activity'), hideOnPhone: true },
          ]} rows={model.efforts.map((e) => {
            const picked = selected.includes(e.id);
            return {
              id: e.id,
              highlight: e.id === reference,
              cells: {
                compare: (
                  <Checkbox checked={picked} disabled={!picked && selected.length >= 3} onChange={() => onToggle(e.id)}
                    slotProps={{ input: { 'aria-label': t('detail.compareEffort', { date: e.date }) } }} />
                ),
                reference: (
                  <Radio checked={reference === e.id} disabled={!picked} onChange={() => onReference(e.id)}
                    slotProps={{ input: { 'aria-label': t('detail.referenceEffort', { date: e.date }) } }} />
                ),
                date: (
                  <>
                    <Link component={RouterLink} to={e.to} color="inherit" underline="hover">{e.date}</Link>
                    <PhoneOnly>{[e.trophy && `${e.trophy.rank}.`, e.time, e.power, e.hr].filter(Boolean).join(' · ')}</PhoneOnly>
                  </>
                ),
                time: (
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    {e.trophy ? <RankTrophy rank={e.trophy.rank} label={e.trophy.label} /> : <Box component="span" sx={{ width: 34 }} />}
                    <span>{e.time ?? noData}</span>
                  </Stack>
                ),
                power: e.power ?? noData, hr: e.hr ?? noData, cadence: e.cadence ?? noData, activity: e.activity ?? noData,
              },
            };
          })} />
        )}
      </Panel>
    </Stack>
  );
}
