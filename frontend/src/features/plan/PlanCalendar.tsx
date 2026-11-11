import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Box, Button, ButtonBase, IconButton, Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';

import CalendarDayDialog from '@/components/training/CalendarDayDialog';
import { useCalendarView } from '@/hooks/useTrainingPlan';
import { getLocale, localized } from '@/i18n';
import type { CalendarDay, TrainingPlan, WorkoutCategory } from '@/types/training';
import { CATEGORY_LABELS } from '@/types/training';
import type { Tone } from '@/ui';
import { EmptyValue, LoadingState, ProfileBand, StatusList, StatusPill, StatusRow, Surface, useTokens } from '@/ui';
import { localDate } from '@/utils/localDate';

import { planMessages } from './messages';
import { dayPlans, plannedMinutes, plannedTss, weekOf } from './planMath';


const DAY_HEADERS = localized<string[]>({
  pl: ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
});

const STATUS_TONE: Record<TrainingPlan['status'], Tone> = { PLANNED: 'primary', COMPLETED: 'success', SKIPPED: 'neutral', PARTIAL: 'warning' };
const STATUS_BAR = { PLANNED: 'primary.main', COMPLETED: 'success.main', SKIPPED: 'text.disabled', PARTIAL: 'warning.main' } as const;

const emptyDay = (date: string): CalendarDay => ({ date, planned: null, actual: null, compliance: null });
const at = (date: string) => new Date(`${date}T12:00:00`);
const formatDate = (date: string, options: Intl.DateTimeFormatOptions) => at(date).toLocaleDateString(getLocale(), options);
const formatTime = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')} h`;

export function planName(plan: TrainingPlan): string {
  return plan.workoutTemplateName ?? CATEGORY_LABELS[plan.plannedType as WorkoutCategory] ?? plan.plannedType ?? '';
}

function monthGrid(year: number, month: number): string[][] {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - ((first.getDay() + 6) % 7));
  const weeks: string[][] = [];
  for (let week = 0; week < 6; week += 1) {
    const dates = Array.from({ length: 7 }, (_, day) => localDate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + week * 7 + day)));
    if (week > 3 && at(dates[0]!).getMonth() !== month) break;
    weeks.push(dates);
  }
  return weeks;
}

/** Plan → Calendar: week load headline, month grid with one status bar per day, this week's list and the chosen day. */
export default function PlanCalendar() {
  const t = planMessages.useT();
  const tokens = useTokens();
  const today = localDate();
  const [cursor, setCursor] = useState(() => ({ year: at(today).getFullYear(), month: at(today).getMonth() }));
  const [selectedDate, setSelectedDate] = useState(today);
  const [dialogDay, setDialogDay] = useState<CalendarDay | null>(null);
  const from = localDate(new Date(cursor.year, cursor.month, 1));
  const to = localDate(new Date(cursor.year, cursor.month + 1, 0));
  const { data: days, isLoading } = useCalendarView(from, to);
  const dayMap = useMemo(() => new Map((days ?? []).map(day => [day.date, day])), [days]);
  const weeks = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor]);

  const moveMonth = (step: number) => {
    const next = new Date(cursor.year, cursor.month + step, 1);
    setCursor({ year: next.getFullYear(), month: next.getMonth() });
    const nextFrom = localDate(next);
    setSelectedDate(today.slice(0, 7) === nextFrom.slice(0, 7) ? today : nextFrom);
  };

  if (isLoading) return <LoadingState message={t('loadingCalendar')} />;

  const dayOf = (date: string) => dayMap.get(date) ?? emptyDay(date);
  const week = weekOf(selectedDate).map(dayOf);
  const weekTss = Math.round(week.reduce((sum, day) => sum + plannedTss(day), 0));
  const weekSessions = week.reduce((sum, day) => sum + dayPlans(day).length, 0);
  const weekRange = `${formatDate(week[0]!.date, { day: 'numeric', month: 'short' })} – ${formatDate(week[6]!.date, { day: 'numeric', month: 'short' })}`;
  const monthLabel = new Date(cursor.year, cursor.month).toLocaleString(getLocale(), { month: 'long', year: 'numeric' });
  const monthDates = weeks.flat().filter(date => date >= from && date <= to);

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('weekLoad')}</Typography>
        <Typography component="h2" variant="h2" sx={{ ...tokens.type.display, fontVariantNumeric: 'tabular-nums' }}>
          {weekTss} <Box component="span" sx={{ fontSize: '0.5em' }}>{t('tssUnit')}</Box>
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {t('weekSummary', { sessions: weekSessions, time: formatTime(week.reduce((sum, day) => sum + plannedMinutes(day), 0)), range: weekRange })}
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 7fr) minmax(0, 5fr)' }, alignItems: 'start' }}>
        <Surface padding="sm">
          <Stack direction="row" sx={{ alignItems: 'center', mb: 1.5 }}>
            <IconButton onClick={() => moveMonth(-1)} aria-label={t('prevMonthAria')}><ChevronLeftIcon /></IconButton>
            <Typography component="h3" variant="h6" sx={{ flex: 1, textAlign: 'center', textTransform: 'capitalize' }}>{monthLabel}</Typography>
            <IconButton onClick={() => moveMonth(1)} aria-label={t('nextMonthAria')}><ChevronRightIcon /></IconButton>
          </Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 0.5 }}>
            {DAY_HEADERS.map(header => (
              <Typography key={header} aria-hidden variant="caption" sx={{ textAlign: 'center', color: 'text.secondary', fontWeight: tokens.type.weight.label, pb: 0.5 }}>{header}</Typography>
            ))}
            {weeks.flat().map(date => (
              <DayCell key={date} day={dayOf(date)} inMonth={date >= from && date <= to} isToday={date === today}
                selected={date === selectedDate} onSelect={() => setSelectedDate(date)} />
            ))}
          </Box>
        </Surface>

        <Stack spacing={2.5}>
          <Surface padding="sm">
            <Typography component="h3" variant="h6" sx={{ px: 1 }}>{t('thisWeek')}</Typography>
            <StatusList ariaLabel={t('thisWeek')}>
              {week.map(day => <WeekRow key={day.date} day={day} />)}
            </StatusList>
          </Surface>
          <DayPanel day={dayOf(selectedDate)} onOpen={() => setDialogDay(dayOf(selectedDate))} />
        </Stack>
      </Box>

      <Surface padding="sm">
        <Typography component="h3" variant="h6" sx={{ px: 1, mb: 1 }}>{t('rhythmTitle')}</Typography>
        <ProfileBand values={monthDates.map((_, index) => monthDates.slice(Math.max(0, index - 6), index + 1).reduce((sum, date) => sum + plannedTss(dayOf(date)), 0))} markerIndex={Math.max(0, monthDates.indexOf(selectedDate))}
          ariaLabel={t('rhythmAria', { month: monthLabel })} />
      </Surface>

      <CalendarDayDialog key={dialogDay?.date ?? 'closed'} day={dialogDay} open={dialogDay !== null} onClose={() => setDialogDay(null)} />
    </Stack>
  );
}

function DayCell({ day, inMonth, isToday, selected, onSelect }: { day: CalendarDay; inMonth: boolean; isToday: boolean; selected: boolean; onSelect: () => void }) {
  const t = planMessages.useT();
  const tokens = useTokens();
  const plans = dayPlans(day);
  const first = plans[0];
  const summary = plans.length ? plans.map(plan => `${planName(plan)} ${plan.plannedTss ?? ''}`.trim()).join(', ') : day.actual?.name ?? t('noPlanSummary');
  return (
    <ButtonBase aria-pressed={selected} onClick={onSelect}
      aria-label={t('calendarDayAria', { date: formatDate(day.date, { day: 'numeric', month: 'long', year: 'numeric' }), summary })}
      sx={{
        display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', gap: 0.75,
        minHeight: { xs: 52, md: 76 }, p: 0.75, textAlign: 'left', borderRadius: `${tokens.radius.control / 1.5}px`,
        border: `1px solid ${selected ? tokens.action.primary : tokens.surfaceBorder}`,
        bgcolor: selected ? tokens.activeOverlay : 'transparent', opacity: inMonth ? 1 : 0.5, transition: tokens.transition,
        '&:hover': { bgcolor: selected ? tokens.activeOverlay : tokens.hoverOverlay }, '&.Mui-focusVisible': { boxShadow: tokens.focusRing },
      }}>
      <Typography variant="caption" sx={{ fontWeight: isToday ? tokens.type.weight.display : tokens.type.weight.regular, color: isToday ? tokens.action.primaryInk : 'text.primary' }}>
        {at(day.date).getDate()}
      </Typography>
      {first || day.actual ? (
        <Box aria-hidden sx={{ height: 4, borderRadius: `${tokens.radius.pill}px`, bgcolor: first ? STATUS_BAR[first.status] : 'success.main' }} />
      ) : null}
      {first ? (
        <Typography aria-hidden variant="caption" noWrap sx={{ display: { xs: 'none', md: 'block' }, color: 'text.secondary' }}>
          {planName(first)}{plans.length > 1 ? ` +${plans.length - 1}` : ''}
        </Typography>
      ) : null}
    </ButtonBase>
  );
}

function WeekRow({ day }: { day: CalendarDay }) {
  const t = planMessages.useT();
  const plans = dayPlans(day);
  const date = formatDate(day.date, { weekday: 'short', day: 'numeric', month: 'numeric' });
  const done = plans.length > 0 && plans.every(plan => plan.status === 'COMPLETED');
  return (
    <StatusRow
      label={plans.length ? plans.map(planName).join(' + ') : t('restDay')}
      description={plans.length ? `${date} · ${t('sessionMeta', { minutes: plannedMinutes(day), tss: Math.round(plannedTss(day)) })}` : date}>
      {done ? <CheckCircleIcon color="success" aria-label={t('doneAria')} /> : null}
    </StatusRow>
  );
}

function DayPanel({ day, onOpen }: { day: CalendarDay; onOpen: () => void }) {
  const t = planMessages.useT();
  const tokens = useTokens();
  const plans = dayPlans(day);
  const first = plans[0];
  const tsb = day.projection?.projectedTsb;
  return (
    <Surface padding="sm" aria-label={t('selectedDayTitle')} component="section">
      <Box sx={{ px: 1 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary', '&::first-letter': { textTransform: 'uppercase' } }}>
          {formatDate(day.date, { weekday: 'long', day: 'numeric', month: 'long' })}
        </Typography>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
          <Typography component="h3" variant="h3" sx={tokens.type.display}>
            {first ? plans.map(planName).join(' + ') : t('noPlanTitle')}
          </Typography>
          {first ? <StatusPill size="sm" tone={STATUS_TONE[first.status]} label={t(`status.${first.status}`)} /> : null}
        </Stack>
        {!first && !day.actual ? <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>{t('noPlanDescription')}</Typography> : null}
        {first?.plannedDescription ? <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>{first.plannedDescription}</Typography> : null}
      </Box>
      {first || day.actual ? (
        <StatusList>
          {first ? <StatusRow label={t('durationLabel')}><Typography>{formatTime(plannedMinutes(day))}</Typography></StatusRow> : null}
          {first ? <StatusRow label={t('tssLabel')}><Typography>{Math.round(plannedTss(day))}</Typography></StatusRow> : null}
          {day.actual ? <StatusRow label={t('rideLabel')} description={day.actual.name}>
            <Typography>{day.actual.tss != null ? `${day.actual.tss} TSS` : <EmptyValue label={t('noValue')} />}</Typography>
          </StatusRow> : null}
          {day.compliance != null ? <StatusRow label={t('complianceLabel')}><Typography>{day.compliance}%</Typography></StatusRow> : null}
          {day.execution ? <StatusRow label={t('executionLabel')} description={day.execution.description}><Typography>{day.execution.label}</Typography></StatusRow> : null}
          {tsb != null ? <StatusRow label={t('tsbForecastLabel')}><Typography>{`${tsb > 0 ? '+' : ''}${Math.round(tsb)}`}</Typography></StatusRow> : null}
          {day.adjustment ? <StatusRow label={t('suggestionLabel')} description={day.adjustment.description}><Typography>{day.adjustment.title}</Typography></StatusRow> : null}
        </StatusList>
      ) : null}
      <Box sx={{ px: 1, pt: 1.5 }}>
        <Button variant={first ? 'contained' : 'outlined'} onClick={onOpen}>{t('openDay')}</Button>
      </Box>
    </Surface>
  );
}

