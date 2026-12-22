import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import FitnessCenterOutlinedIcon from '@mui/icons-material/FitnessCenterOutlined';
import NorthRoundedIcon from '@mui/icons-material/NorthRounded';
import PedalBikeOutlinedIcon from '@mui/icons-material/PedalBikeOutlined';
import { Box, Pagination, Stack, Typography } from '@mui/material';
import { visuallyHidden } from '@mui/utils';

import { activityMessages } from '@/features/history/activityMessages';
import { DataTable, EmptyValue, PageHeader, Panel, PhoneOnly, RouteTrace, StatusPill } from '@/ui';

import { historyMessages } from './messages';

import type { HistoryRow } from './historyModel';
import type { ReactNode } from 'react';

export interface HistoryViewProps {
  title: string;
  subtitle: string;
  /** Sport and date-range selects (and the custom date fields when picked). */
  filters: ReactNode;
  /** "Znaleziono aktywności:" + the number. */
  total?: { label: string; value: string };
  /** The list / calendar / map switch. */
  views: ReactNode;
  /** List view rows; null shows `body` instead (calendar, map, loading, empty, error). */
  rows: HistoryRow[] | null;
  body?: ReactNode;
  pagination?: { summary: string; page: number; count: number; onChange: (page: number) => void; perPage: ReactNode; ariaLabel: (type: string, page: number | null, selected: boolean) => string };
}

/** The history screen (mockup `v2/history.webp`): header, filters + count + view switch, the rides table, paging. Props only. */
export default function HistoryView({ title, subtitle, filters, total, views, rows, body, pagination }: HistoryViewProps) {
  const t = historyMessages.useT();
  const ta = activityMessages.useT();
  const columns = [
    { key: 'activity', label: t('page.columns.activity') },
    { key: 'distance', label: t('page.columns.distance'), hideOnPhone: true },
    { key: 'time', label: t('page.columns.time'), hideOnPhone: true },
    { key: 'power', label: t('page.columns.power'), hideOnPhone: true },
    { key: 'hr', label: t('page.columns.hr'), hideOnPhone: true },
    { key: 'elevation', label: t('page.columns.elevation'), hideOnPhone: true },
    { key: 'score', label: t('page.columns.score'), align: 'center' as const, hideOnPhone: true },
    { key: 'type', label: t('page.columns.type'), hideOnPhone: true },
    { key: 'segments', label: <Box component="span" sx={visuallyHidden}>{t('page.columns.segments')}</Box>, hideOnPhone: true },
    { key: 'route', label: <Box component="span" sx={visuallyHidden}>{t('page.columns.route')}</Box>, hideOnPhone: true },
  ];
  return (
    <Stack spacing={3}>
      <PageHeader title={title} description={subtitle} />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2.5, alignItems: 'center' }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2.5, flex: '1 1 600px' }}>{filters}</Box>
        {total ? (
          <Typography variant="body1" sx={{ whiteSpace: 'nowrap' }}>
            {total.label} <Typography component="strong" variant="h4">{total.value}</Typography>
          </Typography>
        ) : null}
        {views}
      </Box>
      <Panel sx={{ px: { xs: 1, md: 2 }, pt: 2.5 }}>
        {rows ? (
          <DataTable size="lg" ariaLabel={t('page.listAriaLabel')} columns={columns} rows={rows.map((row, index) => ({
            id: row.id,
            to: row.to,
            highlight: index === 0,
            cells: {
              activity: (
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                  {!row.ride ? <FitnessCenterOutlinedIcon /> : row.virtual ? <PedalBikeOutlinedIcon /> : <DirectionsBikeOutlinedIcon color={index === 0 ? 'primary' : 'inherit'} />}
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="displaySmall" component="span" sx={{ display: 'block' }}>{row.name}</Typography>
                    <Typography variant="body2" component="span">{row.meta}</Typography>
                    <PhoneOnly>{row.summary}</PhoneOnly>
                  </Box>
                </Stack>
              ),
              distance: row.distance,
              time: row.time,
              power: row.power,
              hr: row.hr,
              elevation: row.elevation,
              score: row.score ? <StatusPill tone="success" label={row.score} /> : <EmptyValue label={t('row.noData')} />,
              type: row.type ? <StatusPill variant="outline" eyebrow tone={row.type.tone} label={row.type.label} /> : null,
              segments: row.segments > 0 ? (
                <Stack spacing={0.25}>
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                    <EmojiEventsOutlinedIcon fontSize="small" />
                    <Typography variant="body2" component="span">{ta('listCard.segmentsCount', { count: row.segments })}</Typography>
                  </Stack>
                  {row.records > 0 ? (
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                      <NorthRoundedIcon fontSize="small" color="success" />
                      <Typography variant="body2" component="span" color="success">{ta('listCard.newRecordsCount', { count: row.records })}</Typography>
                    </Stack>
                  ) : null}
                </Stack>
              ) : <EmptyValue label={t('row.noData')} />,
              route: <RouteTrace path={row.route?.path ?? null} start={row.route?.start} ariaLabel={row.route ? t('page.route', { name: row.name }) : t('page.noRoute')} />,
            },
          }))} />
        ) : body}
        {rows && pagination ? (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr auto 1fr' }, gap: 2, alignItems: 'center', pt: 4, pb: 1, px: 1 }}>
            <Typography variant="body1">{pagination.summary}</Typography>
            <Pagination count={pagination.count} page={pagination.page} onChange={(_, value) => pagination.onChange(value)} getItemAriaLabel={pagination.ariaLabel}
              showFirstButton={false} showLastButton={false} />
            <Box sx={{ justifySelf: { md: 'end' } }}>{pagination.perPage}</Box>
          </Box>
        ) : null}
      </Panel>
    </Stack>
  );
}
