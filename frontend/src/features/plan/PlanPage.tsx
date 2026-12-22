import AutoGraphOutlinedIcon from '@mui/icons-material/AutoGraphOutlined';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import FitnessCenterOutlinedIcon from '@mui/icons-material/FitnessCenterOutlined';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import { Alert, Box, Stack } from '@mui/material';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import PolishDateField from '@/components/common/PolishDateField';
import AddToCalendarDialog from '@/features/plan/dialogs/AddToCalendarDialog';
import CalendarDayDialog from '@/features/plan/dialogs/CalendarDayDialog';
import { trainingMessages } from '@/features/plan/dialogs/messages';
import WorkoutDetailDialog from '@/features/plan/dialogs/WorkoutDetailDialog';
import { RAMP_TEST_NAMES, rampTestSteps } from '@/features/workout/rampTest';
import { useSaveTrainingContext, useTrainingContext, useWeeklyReview } from '@/hooks/useTrainingContext';
import { useCalendarView, useCreateWorkoutEntry, useDeleteWorkoutTemplate, useImportZwo, useUpdatePlanStatus, useWorkoutTemplates } from '@/hooks/useTrainingPlan';
import { getLanguage, getLocale } from '@/i18n';
import type { CalendarDay, WorkoutTemplate } from '@/types/training';
import { LoadingState, Page, SegmentedTabs } from '@/ui';
import { dayParam, localDate } from '@/utils/localDate';

import { buildCalendarModel, loadWindow, monthRange } from './calendarModel';
import { buildReviewModel } from './contextModel';
import { buildLibraryModel, NO_FILTERS, type LibraryFilters } from './libraryModel';
import { planMessages } from './messages';
import PlanCalendarView from './PlanCalendarView';
import PlanContextView from './PlanContextView';
import PlanLibraryView from './PlanLibraryView';
import { dayOrEmpty, estimatedScenario, numericDate, shiftMonth, utcDayLabel } from './planMath';
import PlanReviewView from './PlanReviewView';
import PlanScenarioView from './PlanScenarioView';
import { buildScenarioModel, presetEnd, rangePreset, type RangePreset } from './scenarioModel';
import { useLoadScenario, type LoadScenario } from './useLoadScenario';

type PlanTab = 'calendar' | 'library' | 'scenario' | 'context' | 'review';
const TABS: PlanTab[] = ['calendar', 'library', 'scenario', 'context', 'review'];

/** Training goal and deadline of the context, labelled ("Rozwój FTP"); null without a goal. */
function useSeason() {
  const { data } = useTrainingContext();
  const tt = trainingMessages.useT();
  return useMemo(() => (data?.goalType
    ? { goal: tt(`trainingContextPanel.goalOptions.${data.goalType.toLowerCase() as 'ftp'}`), deadline: data.deadline ?? null }
    : null), [data, tt]);
}

/** Adapter of Plan `/training`: section tabs in the URL; each tab maps its hooks to a model and a props-only view. */
export default function PlanPage() {
  const t = planMessages.useT();
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab') as PlanTab | null;
  const tab: PlanTab = requested && TABS.includes(requested) ? requested : 'calendar';

  const changeTab = (next: string) => {
    const updated = new URLSearchParams(params);
    updated.delete('date'); // the calendar day being planned
    if (next === 'calendar') updated.delete('tab'); else updated.set('tab', next);
    setParams(updated);
  };

  return (
    <Page maxWidth={1600}>
      <Box sx={{ mb: 3 }}>
        <SegmentedTabs ariaLabel={t('tabsAria')} value={tab} onChange={changeTab} items={[
          { value: 'calendar', label: t('tabs.calendar'), icon: <CalendarMonthOutlinedIcon /> },
          { value: 'library', label: t('tabs.library'), icon: <FitnessCenterOutlinedIcon /> },
          { value: 'scenario', label: t('tabs.scenario'), icon: <AutoGraphOutlinedIcon /> },
          { value: 'context', label: t('tabs.context'), icon: <FlagOutlinedIcon /> },
          { value: 'review', label: t('tabs.review'), icon: <FactCheckOutlinedIcon /> },
        ]} />
      </Box>
      {tab === 'calendar' && <CalendarTab />}
      {tab === 'library' && <LibraryTab />}
      {tab === 'scenario' && <ScenarioTab />}
      {tab === 'context' && <ContextTab />}
      {tab === 'review' && <ReviewTab />}
    </Page>
  );
}

/** The backend's readable reason for a rejected file, when it sent one. */
function importError(error: unknown): string {
  return (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? '';
}

function CalendarTab() {
  const t = planMessages.useT();
  const today = localDate();
  const [month, setMonth] = useState(`${today.slice(0, 7)}-01`);
  const [selected, setSelected] = useState(today);
  const [dialogDay, setDialogDay] = useState<CalendarDay | null>(null);
  const grid = monthRange(month);
  const window = loadWindow(today);
  const gridDays = useCalendarView(grid.from, grid.to);
  const windowDays = useCalendarView(window.from, window.to);
  const season = useSeason();
  const updateStatus = useUpdatePlanStatus();
  const locale = getLocale();
  const days = useMemo(() => [...(windowDays.data ?? []), ...(gridDays.data ?? [])], [windowDays.data, gridDays.data]);
  const model = useMemo(() => buildCalendarModel({ month, selected, today, days, season, t, locale }), [month, selected, today, days, season, t, locale]);

  if (gridDays.isLoading) return <LoadingState message={t('loadingCalendar')} />;

  const moveMonth = (step: -1 | 1) => {
    const next = shiftMonth(month, step, today);
    setMonth(next.month);
    setSelected(next.selected);
  };
  const openDay = () => setDialogDay(dayOrEmpty(days, selected));

  return (
    <>
      <PlanCalendarView model={model} onSelect={setSelected} onMonth={moveMonth} onOpenDay={openDay}
        onComplete={(id) => updateStatus.mutate({ id, status: 'COMPLETED' })} />
      <CalendarDayDialog key={dialogDay?.date ?? 'closed'} day={dialogDay} open={dialogDay !== null} onClose={() => setDialogDay(null)} />
    </>
  );
}

function LibraryTab() {
  const t = planMessages.useT();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<LibraryFilters>(NO_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<WorkoutTemplate | null>(null);
  const [scheduling, setScheduling] = useState<WorkoutTemplate | null>(null);
  // One unfiltered request: the type list needs counts for every category.
  const { data: templates, isLoading } = useWorkoutTemplates();
  const deleteMutation = useDeleteWorkoutTemplate();
  const createEntry = useCreateWorkoutEntry();
  const importZwo = useImportZwo();
  const locale = getLocale();
  const all = useMemo(() => templates ?? [], [templates]);
  const model = useMemo(() => buildLibraryModel({ templates: all, filters, selectedId, t, locale }), [all, filters, selectedId, t, locale]);

  if (isLoading) return <LoadingState message={t('loadingLibrary')} />;
  // an empty library still renders the view: free ride, ramp test and ZWO import are how it gets its first sessions

  const picked = all.find((template) => template.id === model.selected?.id) ?? null;
  const start = () => {
    if (!picked) return;
    createEntry.mutate({ workoutTemplateId: picked.id, date: localDate(), durationMin: picked.targetDurationMin },
      { onSuccess: (plan) => navigate(`/training/workouts/${plan.id}`) });
  };

  // one open step without a target: no template needed, so no seed migration
  const freeRide = () => createEntry.mutate({
    date: localDate(), name: t('freeRide'), scaledSteps: [{ type: 'freeRide', name: t('freeRide'), durationType: 'OPEN' }],
  }, { onSuccess: (plan) => navigate(`/training/workouts/${plan.id}`) });
  const rampTest = () => createEntry.mutate({
    date: localDate(), name: RAMP_TEST_NAMES[getLanguage()], scaledSteps: rampTestSteps(),
  }, { onSuccess: (plan) => navigate(`/training/workouts/${plan.id}`) });

  return (
    <>
      {createEntry.isError ? <Alert severity="error" sx={{ mb: 2 }}>{t('startFailed')}</Alert> : null}
      {importZwo.isError ? <Alert severity="error" sx={{ mb: 2 }}>{t('importFailed')} {importError(importZwo.error)}</Alert> : null}
      <PlanLibraryView model={model} filters={filters} onFilters={setFilters} onSelect={setSelectedId}
        onImportZwo={(file) => importZwo.mutate(file, { onSuccess: (created) => setSelectedId(created.id) })} importing={importZwo.isPending}
        onSchedule={() => setScheduling(picked)} onStart={start} onFreeRide={freeRide} onRampTest={rampTest} starting={createEntry.isPending} onDetails={() => setDetail(picked)} />
      <WorkoutDetailDialog template={detail} open={detail !== null} onClose={() => setDetail(null)}
        onDelete={(id) => { deleteMutation.mutate(id); setDetail(null); }} />
      {/* keyed: the dialog takes its length and date from the workout when it mounts */}
      <AddToCalendarDialog key={scheduling?.id ?? 'closed'} template={scheduling} initialDate={params.get('date') ?? undefined} open={scheduling !== null} onClose={() => setScheduling(null)} />
    </>
  );
}

function ScenarioTab() {
  const t = planMessages.useT();
  const [params, setParams] = useSearchParams();
  const locale = getLocale();
  const from = dayParam(params, 'from') ?? localDate();
  const to = dayParam(params, 'to') ?? presetEnd(from, '6w');
  const preset: RangePreset = params.get('range') === 'custom' ? 'custom' : rangePreset(from, to);
  const [startCtl, setStartCtl] = useState(0);
  const season = useSeason();
  const target = params.get('target') === 'none' ? null : season?.deadline ?? null;

  const scenario = useLoadScenario(from, to, true);
  const noStart = scenario.data?.availability === 'UNKNOWN';
  // Long break: no CTL/ATL before `from` — simulate the plan in the browser from the typed start (empty keys = no request).
  const calendar = useCalendarView(noStart ? from : '', noStart ? to : '');
  const source = useMemo<{ scenario: LoadScenario; startCtl?: number } | null>(() => {
    if (scenario.data?.availability === 'AVAILABLE') return { scenario: scenario.data };
    if (!noStart || !calendar.data) return null;
    return estimatedScenario(from, to, startCtl, calendar.data,
      [t('estimatedAssumptions.start', { ctl: startCtl }), t('estimatedAssumptions.model'), t('estimatedAssumptions.rest')]);
  }, [scenario.data, noStart, calendar.data, from, to, startCtl, t]);
  const model = useMemo(() => (source && source.scenario.points.length
    ? buildScenarioModel({ ...source, target, t, locale }) : null), [source, target, t, locale]);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    next.set('tab', 'scenario');
    for (const [key, value] of Object.entries(changes)) { if (value) next.set(key, value); else next.delete(key); }
    setParams(next);
  };
  const active = noStart ? calendar : scenario;
  const numeric = (date: string) => numericDate(date, locale);

  return (
    <PlanScenarioView
      model={model}
      status={active.isLoading ? 'loading' : active.isError ? 'error' : 'ready'}
      onRetry={() => void active.refetch()}
      range={{ preset, label: `${numeric(from)} – ${numeric(to)}` }}
      onPreset={(next) => update(next === 'custom' ? { from, to, range: 'custom' } : { from, to: presetEnd(from, next), range: null })}
      customRange={preset === 'custom' ? (
        <Stack direction="row" spacing={1.5}>
          <PolishDateField size="small" label={t('fromLabel')} value={from} onChange={(value) => update({ from: value, to, range: 'custom' })} slotProps={{ inputLabel: { shrink: true } }} />
          <PolishDateField size="small" label={t('toLabel')} value={to} notBefore={from} onChange={(value) => update({ from, to: value, range: 'custom' })} slotProps={{ inputLabel: { shrink: true } }} />
        </Stack>
      ) : undefined}
      target={{
        value: target ?? 'none',
        options: [
          { value: 'none', label: t('noTarget') },
          ...(season?.deadline ? [{ value: season.deadline, label: t('targetOption', { goal: season.goal, date: numeric(season.deadline) }) }] : []),
        ],
      }}
      onTarget={(value) => update({ target: value === 'none' ? 'none' : null })}
      noStart={noStart ? { startCtl, onStartCtl: setStartCtl } : null}
    />
  );
}

function ContextTab() {
  const context = useTrainingContext();
  const save = useSaveTrainingContext();
  const locale = getLocale();
  return (
    <PlanContextView
      context={context.data ?? null}
      status={context.isLoading ? 'loading' : context.isError || !context.data ? 'error' : 'ready'}
      onRetry={() => void context.refetch()}
      onSave={(form, onSaved) => save.mutate(form, { onSuccess: onSaved })}
      save={{ pending: save.isPending, error: save.isError, success: save.isSuccess }}
      today={localDate()}
      formatDay={(value) => utcDayLabel(value, locale)}
    />
  );
}

function ReviewTab() {
  const review = useWeeklyReview();
  const locale = getLocale();
  const model = useMemo(() => (review.data ? buildReviewModel(review.data, locale) : null), [review.data, locale]);
  return (
    <PlanReviewView model={model} status={review.isLoading ? 'loading' : review.isError || !model ? 'error' : 'ready'} onRetry={() => void review.refetch()} />
  );
}
