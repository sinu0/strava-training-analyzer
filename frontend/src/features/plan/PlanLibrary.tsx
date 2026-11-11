import SearchIcon from '@mui/icons-material/Search';
import { Box, Button, ButtonBase, InputAdornment, Stack, TextField, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useMemo, useState } from 'react';

import AddToCalendarDialog from '@/components/training/AddToCalendarDialog';
import { toProfileSegments } from '@/components/training/workoutChartUtils';
import WorkoutDetailDialog from '@/components/training/WorkoutDetailDialog';
import WorkoutPowerChart from '@/components/training/WorkoutPowerChart';
import { useDeleteWorkoutTemplate, useWorkoutTemplates } from '@/hooks/useTrainingPlan';
import { getLocale } from '@/i18n';
import type { WorkoutCategory, WorkoutTemplate } from '@/types/training';
import { CATEGORY_LABELS } from '@/types/training';
import { EmptyState, LoadingState, PowerProfileThumb, StatusPill, Surface, useTokens } from '@/ui';

import KeyNumber from './KeyNumber';
import { planMessages } from './messages';


const CATEGORIES = Object.keys(CATEGORY_LABELS) as WorkoutCategory[];
const formatIf = (value: number) => value.toLocaleString(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Plan → Library: workout type list with counts, searchable list of tiles with a power profile, and the chosen
 * workout beside it (on the phone a tile opens the detail dialog instead).
 */
export default function PlanLibrary() {
  const t = planMessages.useT();
  const theme = useTheme();
  const tokens = useTokens();
  const phone = useMediaQuery(theme.breakpoints.down('md'));
  const [category, setCategory] = useState<WorkoutCategory | undefined>();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<WorkoutTemplate | null>(null);
  const [scheduling, setScheduling] = useState<WorkoutTemplate | null>(null);
  // One unfiltered request: the type list needs counts for every category.
  const { data: templates, isLoading } = useWorkoutTemplates();
  const deleteMutation = useDeleteWorkoutTemplate();

  const all = useMemo(() => templates ?? [], [templates]);
  const counts = useMemo(() => new Map(CATEGORIES.map(cat => [cat, all.filter(item => item.category === cat).length])), [all]);
  const needle = query.trim().toLocaleLowerCase(getLocale());
  const visible = all.filter(item => (!category || item.category === category) && (!needle || item.name.toLocaleLowerCase(getLocale()).includes(needle)));
  const selected = visible.find(item => item.id === selectedId) ?? visible[0] ?? null;

  if (isLoading) return <LoadingState message={t('loadingLibrary')} />;
  if (!all.length) return <EmptyState title={t('libraryEmptyTitle')} description={t('libraryEmptyDescription')} />;

  const pick = (template: WorkoutTemplate) => (phone ? setDetail(template) : setSelectedId(template.id));

  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={4} sx={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
        <Typography component="h2" variant="h2" sx={tokens.type.display}>{t('libraryCount', { count: all.length })}</Typography>
        <Typography variant="body1" sx={{ color: 'text.secondary' }}>{t('libraryTypes', { count: [...counts.values()].filter(Boolean).length })}</Typography>
      </Stack>

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', md: '200px minmax(0, 1fr)', lg: '200px minmax(0, 1fr) minmax(0, 0.9fr)' } }}>
        <CategoryNav category={category} onChange={setCategory} total={all.length} counts={counts} />

        <Stack spacing={1.5} sx={{ minWidth: 0 }}>
          <TextField size="small" placeholder={t('searchLabel')} value={query} onChange={event => setQuery(event.target.value)}
            slotProps={{ htmlInput: { 'aria-label': t('searchLabel') }, input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> } }} />
          {visible.length ? (
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
              {visible.map(template => (
                <li key={template.id}>
                  <WorkoutTile template={template} selected={!phone && template.id === selected?.id} onSelect={() => pick(template)} />
                </li>
              ))}
            </Box>
          ) : <Typography variant="body2" sx={{ color: 'text.secondary', py: 2 }}>{t('noMatch')}</Typography>}
        </Stack>

        {selected && !phone ? (
          <Box sx={{ gridColumn: { md: '1 / -1', lg: 'auto' } }}>
            <WorkoutPanel template={selected} onSchedule={() => setScheduling(selected)} onDetails={() => setDetail(selected)} />
          </Box>
        ) : null}
      </Box>

      <WorkoutDetailDialog template={detail} open={detail !== null} onClose={() => setDetail(null)}
        onDelete={id => { deleteMutation.mutate(id); setDetail(null); }} />
      <AddToCalendarDialog template={scheduling} open={scheduling !== null} onClose={() => setScheduling(null)} />
    </Stack>
  );
}

function CategoryNav({ category, onChange, total, counts }: {
  category?: WorkoutCategory; onChange: (next?: WorkoutCategory) => void; total: number; counts: Map<WorkoutCategory, number>;
}) {
  const t = planMessages.useT();
  const tokens = useTokens();
  const items: Array<[WorkoutCategory | undefined, string, number]> = [
    [undefined, t('allCategories'), total],
    ...CATEGORIES.filter(cat => counts.get(cat)).map(cat => [cat, CATEGORY_LABELS[cat], counts.get(cat) ?? 0] as [WorkoutCategory, string, number]),
  ];
  return (
    <Box component="nav" aria-label={t('categoriesAria')} sx={{ minWidth: 0 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1, display: { xs: 'none', md: 'block' } }}>{t('categoriesAria')}</Typography>
      <Box sx={{ display: 'flex', flexDirection: { xs: 'row', md: 'column' }, gap: 0.5, overflowX: { xs: 'auto', md: 'visible' }, pb: { xs: 0.5, md: 0 } }}>
        {items.map(([value, label, count]) => {
          const active = value === category;
          return (
            <ButtonBase key={label} aria-pressed={active} onClick={() => onChange(value)} sx={{
              display: 'flex', justifyContent: 'space-between', gap: 2, flexShrink: 0, px: 1.5, py: 1,
              borderRadius: `${tokens.radius.control}px`, bgcolor: active ? tokens.activeOverlay : 'transparent',
              color: active ? tokens.action.primaryInk : 'text.primary', fontWeight: active ? tokens.type.weight.label : tokens.type.weight.regular,
              '&:hover': { bgcolor: active ? tokens.activeOverlay : tokens.hoverOverlay }, '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
            }}>
              <span>{label}</span>
              <Box component="span" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{count}</Box>
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}

function WorkoutTile({ template, selected, onSelect }: { template: WorkoutTemplate; selected: boolean; onSelect: () => void }) {
  const t = planMessages.useT();
  const tokens = useTokens();
  return (
    <ButtonBase aria-pressed={selected} onClick={onSelect} sx={{
      width: '100%', display: 'grid', gridTemplateColumns: { xs: '88px minmax(0, 1fr)', sm: '128px minmax(0, 1fr) auto' }, gap: 2,
      alignItems: 'center', textAlign: 'left', p: 1.5, borderRadius: `${tokens.radius.panel}px`,
      border: `1px solid ${selected ? tokens.action.primary : tokens.surfaceBorder}`, bgcolor: selected ? tokens.activeOverlay : 'transparent',
      transition: tokens.transition, '&:hover': { bgcolor: selected ? tokens.activeOverlay : tokens.hoverOverlay }, '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
    }}>
      <PowerProfileThumb segments={toProfileSegments(template.steps)} height={40}
        ariaLabel={t('profileAria', { name: template.name, minutes: template.targetDurationMin })} />
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: tokens.type.weight.label }} noWrap>{template.name}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }} noWrap>
          {CATEGORY_LABELS[template.category]}
          <Box component="span" sx={{ display: { sm: 'none' } }}>{` · ${template.targetDurationMin} min · ${template.targetTss} TSS`}</Box>
        </Typography>
      </Box>
      <Stack direction="row" spacing={2.5} sx={{ display: { xs: 'none', sm: 'flex' }, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
        <Typography variant="body2">{template.targetDurationMin} min</Typography>
        <Typography variant="body2">{template.targetTss} TSS</Typography>
        <Typography variant="body2">{formatIf(template.intensityFactor)} IF</Typography>
      </Stack>
    </ButtonBase>
  );
}

function WorkoutPanel({ template, onSchedule, onDetails }: { template: WorkoutTemplate; onSchedule: () => void; onDetails: () => void }) {
  const t = planMessages.useT();
  const tokens = useTokens();
  return (
    <Surface padding="md" component="section" aria-label={template.name}>
      <StatusPill size="sm" tone="primary" label={CATEGORY_LABELS[template.category]} />
      <Typography component="h3" variant="h3" sx={{ ...tokens.type.display, mt: 1.5 }}>{template.name}</Typography>
      {template.description ? <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>{template.description}</Typography> : null}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2, my: 2.5 }}>
        <KeyNumber label={t('durationCaption')} value={template.targetDurationMin} unit={t('minutesUnit')} />
        <KeyNumber label={t('loadCaption')} value={template.targetTss} unit="TSS" />
        <KeyNumber label={t('intensityCaption')} value={formatIf(template.intensityFactor)} unit="IF" />
      </Box>
      <WorkoutPowerChart steps={template.steps} compact />
      <Stack direction="row" spacing={1.5} sx={{ mt: 2.5, flexWrap: 'wrap', rowGap: 1 }}>
        <Button variant="contained" onClick={onSchedule}>{t('scheduleWorkout')}</Button>
        <Button variant="outlined" onClick={onDetails}>{t('workoutDetails')}</Button>
      </Stack>
    </Surface>
  );
}
