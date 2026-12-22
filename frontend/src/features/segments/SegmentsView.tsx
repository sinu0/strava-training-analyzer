import SortRoundedIcon from '@mui/icons-material/SortRounded';
import StarBorderRoundedIcon from '@mui/icons-material/StarBorderRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded';
import TerrainOutlinedIcon from '@mui/icons-material/TerrainOutlined';
import { Box, Button, FormControlLabel, IconButton, Pagination, Stack, Switch, Typography } from '@mui/material';
import { visuallyHidden } from '@mui/utils';

import { DataTable, EmptyValue, PageHeader, Panel, PhoneOnly, SearchField, FilterSelect, StatusList, StatusRow } from '@/ui';

import { segmentsMessages } from './messages';

import type { SegmentListParams, SegmentRow } from './segmentsModel';
import type { ReactNode } from 'react';

/** A segment / matched-route backfill that has not completed, with its run button. */
export interface SegmentJob {
  key: string;
  label: string;
  description: string;
  /** The contained (primary) button; the other job gets an outlined one. */
  primary: boolean;
  disabled: boolean;
  onRun: () => void;
}

export type SegmentFilterKey = 'q' | 'sort' | 'distance' | 'favorite' | 'climbs';

export interface SegmentsViewProps {
  filters: Omit<SegmentListParams, 'page'>;
  /** URL value of the changed filter; '' clears it (switch off). */
  onFilterChange: (key: SegmentFilterKey, value: string) => void;
  /** Number of segments matching the filters. */
  total?: number;
  jobs: SegmentJob[];
  /** Table rows; null shows `body` instead (loading, error, empty). */
  rows: SegmentRow[] | null;
  body?: ReactNode;
  onToggleFavorite: (row: SegmentRow) => void;
  /** Shown when there is more than one page. */
  pagination?: { page: number; count: number; onChange: (page: number) => void };
}

const SORTS = ['recent', 'attempts', 'distance', 'best', 'name'] as const;
const DISTANCES = ['all', 'short', 'medium', 'long'] as const;

/** The segments catalogue (history-list look): header, search + filters + count, backfill jobs, the segments table, paging. Props only. */
export default function SegmentsView({ filters, onFilterChange, total, jobs, rows, body, onToggleFavorite, pagination }: SegmentsViewProps) {
  const t = segmentsMessages.useT();
  const columns = [
    { key: 'segment', label: t('list.columnSegment') },
    { key: 'distance', label: t('list.metricDistance'), hideOnPhone: true },
    { key: 'grade', label: t('list.metricGrade'), hideOnPhone: true },
    { key: 'attempts', label: t('list.columnAttempts'), hideOnPhone: true },
    { key: 'best', label: t('list.metricBest'), strong: true, hideOnPhone: true },
    { key: 'favorite', label: <Box component="span" sx={visuallyHidden}>{t('list.columnFavorite')}</Box>, align: 'right' as const },
  ];
  const empty = <EmptyValue label={t('detail.noValue')} />;
  return (
    <Stack spacing={3}>
      <Box data-section="header"><PageHeader title={t('list.title')} description={t('list.subtitle')} /></Box>
      <Box data-section="filters" sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
        <Box sx={{ flex: '1 1 280px', minWidth: 0 }}>
          <SearchField value={filters.query} onChange={(value) => onFilterChange('q', value)} placeholder={t('list.searchLabel')} />
        </Box>
        <Box sx={{ width: { xs: '100%', sm: 270 } }}>
          <FilterSelect label={t('list.sortLabel')} ariaLabel={t('list.sortLabel')} icon={<SortRoundedIcon />} value={filters.sort}
            onChange={(value) => onFilterChange('sort', value)} options={SORTS.map((value) => ({ value, label: t(`list.sortOptions.${value}`) }))} />
        </Box>
        <Box sx={{ width: { xs: '100%', sm: 220 } }}>
          <FilterSelect label={t('list.distanceLabel')} ariaLabel={t('list.distanceLabel')} icon={<StraightenRoundedIcon />} value={filters.distance}
            onChange={(value) => onFilterChange('distance', value)} options={DISTANCES.map((value) => ({ value, label: t(`list.distanceOptions.${value}`) }))} />
        </Box>
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', columnGap: 3, pl: 1.5 }}>
          <FormControlLabel sx={{ whiteSpace: 'nowrap', mr: 0 }} label={t('list.favoriteOnly')}
            control={<Switch checked={filters.favorite} onChange={(event) => onFilterChange('favorite', event.target.checked ? 'true' : '')} />} />
          <FormControlLabel sx={{ whiteSpace: 'nowrap', mr: 0 }} label={t('list.climbsOnly')}
            control={<Switch checked={filters.climbs} onChange={(event) => onFilterChange('climbs', event.target.checked ? 'true' : '')} />} />
        </Stack>
        {total != null ? (
          <Typography variant="body1" sx={{ whiteSpace: 'nowrap', ml: { md: 'auto' } }}>
            {t('list.found')} <Typography component="strong" variant="h4">{total}</Typography>
          </Typography>
        ) : null}
      </Box>
      {jobs.length ? (
        <Box data-section="jobs">
          <StatusList>
            {jobs.map((job) => (
              <StatusRow key={job.key} label={job.label} description={job.description}>
                <Button variant={job.primary ? 'contained' : 'outlined'} disabled={job.disabled} onClick={job.onRun}>{t('list.runResume')}</Button>
              </StatusRow>
            ))}
          </StatusList>
        </Box>
      ) : null}
      <Panel sx={{ px: { xs: 1, md: 2 }, pt: 2.5 }}>
        <Box data-section="list">
          {rows ? (
            <DataTable size="lg" ariaLabel={t('list.title')} columns={columns} rows={rows.map((row) => ({
              id: String(row.id),
              to: row.to,
              cells: {
                segment: (
                  <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                    <TerrainOutlinedIcon />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="displaySmall" component="span" sx={{ display: 'block' }}>{row.name}</Typography>
                      {row.city ? <Typography variant="body2" component="span">{row.city}</Typography> : null}
                      <PhoneOnly>{[row.distance, row.grade, row.best && t('list.bestShort', { time: row.best })].filter(Boolean).join(' · ')}</PhoneOnly>
                    </Box>
                  </Stack>
                ),
                distance: row.distance ?? empty,
                grade: row.grade ?? empty,
                attempts: t('list.attempts', { count: row.attempts }),
                best: row.best ?? <EmptyValue label={t('list.metricBest')} />,
                favorite: (
                  // above the row's stretched link, so the star toggles instead of opening the segment
                  <IconButton sx={{ position: 'relative', zIndex: 1 }} onClick={() => onToggleFavorite(row)}
                    aria-label={row.favorite ? t('list.removeFavorite', { name: row.name }) : t('list.addFavorite', { name: row.name })}>
                    {row.favorite ? <StarRoundedIcon color="primary" /> : <StarBorderRoundedIcon />}
                  </IconButton>
                ),
              },
            }))} />
          ) : body}
          {rows && pagination ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', pt: 3, pb: 1 }}>
              <Pagination page={pagination.page} count={pagination.count} onChange={(_, value) => pagination.onChange(value)} />
            </Box>
          ) : null}
        </Box>
      </Panel>
    </Stack>
  );
}
