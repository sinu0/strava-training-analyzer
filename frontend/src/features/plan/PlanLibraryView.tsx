import AirRoundedIcon from '@mui/icons-material/AirRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import DirectionsBikeRoundedIcon from '@mui/icons-material/DirectionsBikeRounded';
import EventRoundedIcon from '@mui/icons-material/EventRounded';
import FileUploadRoundedIcon from '@mui/icons-material/FileUploadRounded';
import FlashOnRoundedIcon from '@mui/icons-material/FlashOnRounded';
import MoreHorizRoundedIcon from '@mui/icons-material/MoreHorizRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded';
import ShortTextRoundedIcon from '@mui/icons-material/ShortTextRounded';
import SpaRoundedIcon from '@mui/icons-material/SpaRounded';
import SportsScoreRoundedIcon from '@mui/icons-material/SportsScoreRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import ViewStreamRoundedIcon from '@mui/icons-material/ViewStreamRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import { useRef } from 'react';

import type { WorkoutCategory } from '@/types/training';
import { ChoiceList, DataTable, FilterSelect, Metric, PageHeader, Panel, PowerProfileThumb, RoundAction, SearchField, StatusPill } from '@/ui';

import { planMessages } from './messages';

import type { LibraryBand, LibraryFilters, LibrarySort, LibraryViewModel } from './libraryModel';
import type { ChangeEvent, ReactNode } from 'react';

export interface PlanLibraryViewProps {
  model: LibraryViewModel;
  filters: LibraryFilters;
  onFilters: (next: LibraryFilters) => void;
  onSelect: (id: string) => void;
  /** Adds the chosen session to the plan (date dialog). */
  onSchedule: () => void;
  /** Plans the chosen session for today and opens it on the trainer. */
  onStart: () => void;
  /** Opens an open-ended ride without targets on the trainer (plans it for today). */
  onFreeRide: () => void;
  /** Opens the ramp test (1-min steps up to failure) on the trainer, planned for today. */
  onRampTest: () => void;
  /** Uploads a chosen .zwo file as a new template. */
  onImportZwo: (file: File) => void;
  importing?: boolean;
  starting?: boolean;
  /** Opens the full session (steps, export, delete). */
  onDetails: () => void;
}

const CATEGORY_ICON: Record<WorkoutCategory | '', ReactNode> = {
  '': <ViewStreamRoundedIcon />,
  RECOVERY: <SpaRoundedIcon />,
  ENDURANCE: <AirRoundedIcon />,
  TEMPO: <ShortTextRoundedIcon />,
  SWEET_SPOT: <BoltRoundedIcon />,
  THRESHOLD: <WarningAmberRoundedIcon />,
  VO2MAX: <FlashOnRoundedIcon />,
  ANAEROBIC: <FlashOnRoundedIcon />,
  SPRINT: <SportsScoreRoundedIcon />,
};

const BAND_KEYS = ['duration', 'tss', 'intensity'] as const;

/** Plan → Library (mockup `plan-library.webp`): type list and filters, searchable session list, the chosen session. Props only. */
export default function PlanLibraryView({ model, filters, onFilters, onSelect, onSchedule, onStart, onFreeRide, onRampTest, onImportZwo, importing, starting, onDetails }: PlanLibraryViewProps) {
  const t = planMessages.useT();
  const set = (patch: Partial<LibraryFilters>) => onFilters({ ...filters, ...patch });
  const hidden = (label: string) => <Box component="span" sx={visuallyHidden}>{label}</Box>;
  const { selected } = model;
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <Stack spacing={4}>
      <Box sx={{ display: 'grid', gap: 3, alignItems: 'center', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) auto' } }}>
        <PageHeader variant="ruled" eyebrow={t('pageEyebrow')} title={t('libraryTitle')} description={t('libraryLead')} />
        <Stack direction="row" spacing={5} divider={<Divider orientation="vertical" flexItem />}>
          <Metric variant="kpi" align="center" label={hidden(t('sessionsCaption'))} value={model.total.value} unit={` ${model.total.unit}`} hint={t('sessionsCaption')} />
          <Metric variant="kpi" align="center" label={hidden(t('typesCaption'))} value={model.types.value} unit={` ${model.types.unit}`} hint={t('typesCaption')} />
        </Stack>
      </Box>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '210px minmax(0, 1fr)', lg: '210px minmax(0, 1fr) minmax(0, 540px)' } }}>
        <Stack spacing={3} component="aside" sx={{ minWidth: 0 }}>
          <Box>
            <Typography variant="h5" component="h2" sx={{ mb: 1.5 }}>{t('categoriesTitle')}</Typography>
            <ChoiceList ariaLabel={t('categoriesTitle')} value={filters.category} onChange={(value) => set({ category: value as LibraryFilters['category'] })}
              items={model.categories.map((category) => ({ ...category, icon: CATEGORY_ICON[category.value] }))} />
          </Box>
          <Divider />
          <Stack spacing={1.5}>
            <Typography variant="h5" component="h2">{t('filtersTitle')}</Typography>
            {BAND_KEYS.map((key) => (
              <Box key={key}>
                <Typography variant="body2" component="p" sx={{ mb: 0.75 }}>{t(`filter.${key}`)}</Typography>
                <FilterSelect ariaLabel={t(`filter.${key}`)} value={filters[key]} onChange={(value) => set({ [key]: value as LibraryBand })}
                  valueLabel={filters[key] ? undefined : t('anyValue')}
                  options={[{ value: '', label: t('anyValue') }, ...(['low', 'mid', 'high'] as const).map((band) => ({ value: band, label: t(`bands.${key}.${band}`) }))]} />
              </Box>
            ))}
            {model.filtered ? (
              <Box>
                <Button variant="text" startIcon={<ReplayRoundedIcon />} onClick={() => onFilters({ ...filters, category: '', query: '', duration: '', tss: '', intensity: '' })}>
                  {t('clearFilters')}
                </Button>
              </Box>
            ) : null}
          </Stack>
          <Divider />
          <Button variant="outlined" startIcon={<DirectionsBikeRoundedIcon />} onClick={onFreeRide} disabled={starting}>{t('freeRide')}</Button>
          <Button variant="outlined" startIcon={<TrendingUpRoundedIcon />} onClick={onRampTest} disabled={starting}>{t('rampTest')}</Button>
          <Button variant="outlined" startIcon={<FileUploadRoundedIcon />} disabled={importing} onClick={() => fileInput.current?.click()}>{t('importZwo')}</Button>
          <Box component="input" ref={fileInput} type="file" accept=".zwo,application/xml,text/xml" hidden aria-label={t('importZwo')} data-testid="zwo-input"
              onChange={(event: ChangeEvent<HTMLInputElement>) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) onImportZwo(file);
              }} />
        </Stack>

        <Stack spacing={2} sx={{ minWidth: 0 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ justifyContent: 'space-between' }}>
            <Box sx={{ flex: 1, maxWidth: { sm: 380 } }}>
              <SearchField value={filters.query} onChange={(query) => set({ query })} placeholder={t('searchLabel')} />
            </Box>
            <Box sx={{ width: { xs: '100%', sm: 200 } }}>
              <FilterSelect ariaLabel={t('sortAria')} value={filters.sort} onChange={(value) => set({ sort: value as LibrarySort })}
                valueLabel={filters.sort ? undefined : t('sort.default')}
                options={(['', 'duration', 'tss', 'intensity'] as const).map((sort) => ({ value: sort, label: t(`sort.${sort || 'default'}`) }))} />
            </Box>
          </Stack>
          {model.rows.length ? (
            <DataTable size="lg" hideHeader ariaLabel={t('listAria')} columns={[
              { key: 'profile', label: t('listColumns.profile') },
              { key: 'name', label: t('listColumns.name') },
              { key: 'duration', label: t('listColumns.duration'), align: 'right' },
              { key: 'tss', label: t('listColumns.tss'), align: 'right', strong: true },
              { key: 'intensity', label: t('listColumns.intensity'), align: 'right' },
            ]} rows={model.rows.map((row) => ({
              id: row.id,
              highlight: row.selected,
              onClick: () => onSelect(row.id),
              cells: {
                name: (
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h6" component="span" sx={{ display: 'block' }}>{row.name}</Typography>
                    <Typography variant="body2" color="text.secondary" component="span">{row.category}</Typography>
                  </Box>
                ),
                profile: <Box sx={{ width: { xs: 96, sm: 150 } }}><PowerProfileThumb segments={row.profile} height={36} ariaLabel={row.profileLabel} /></Box>,
                duration: row.duration,
                tss: row.tss,
                intensity: row.intensity,
              },
            }))} />
          ) : <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>{model.filtered ? t('noMatch') : t('libraryEmptyDescription')}</Typography>}
        </Stack>

        {selected ? (
          <Box component="section" aria-label={selected.name} sx={{ gridColumn: { md: '1 / -1', lg: 'auto' }, alignSelf: 'start', minWidth: 0 }}>
          <Panel>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Stack direction="row" useFlexGap sx={{ flex: 1, minWidth: 0, flexWrap: 'wrap', gap: 1 }}>
                <StatusPill variant="outline" tone="primary" label={selected.category} />
                <StatusPill variant="outline" label={selected.intensity} />
              </Stack>
              <RoundAction variant="outline" size="md" icon={<MoreHorizRoundedIcon />} aria-label={t('workoutDetails')} onClick={onDetails} />
            </Stack>
            <Typography variant="display" component="h2" sx={{ mt: 2.5 }}>{selected.name}</Typography>
            {selected.description ? <Typography variant="body2" sx={{ mt: 1.5 }}>{selected.description}</Typography> : null}
            <Stack direction="row" spacing={{ xs: 1.5, sm: 3 }} divider={<Divider orientation="vertical" flexItem />} sx={{ my: 3 }}>
              {selected.figures.map((figure) => (
                <Box key={figure.key} sx={{ flex: 1 }}><Metric variant="kpi" label={hidden(figure.label)} value={figure.value} unit={` ${figure.unit}`} hint={figure.label} /></Box>
              ))}
            </Stack>
            <PowerProfileThumb segments={selected.profile} height={110} ariaLabel={selected.profileLabel} timeTicks={selected.ticks} />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 3 }}>
              <Button variant="contained" size="large" startIcon={<EventRoundedIcon />} onClick={onSchedule} sx={{ flex: 1 }}>{t('scheduleWorkout')}</Button>
              <Button variant="outlined" size="large" startIcon={<PlayArrowRoundedIcon />} onClick={onStart} disabled={starting} sx={{ flex: 1 }}>{t('startWorkout')}</Button>
            </Stack>
          </Panel>
          </Box>
        ) : null}
      </Box>
    </Stack>
  );
}
