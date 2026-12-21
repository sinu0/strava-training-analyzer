import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import MonitorHeartOutlinedIcon from '@mui/icons-material/MonitorHeartOutlined';
import MoreHorizRoundedIcon from '@mui/icons-material/MoreHorizRounded';
import RadioButtonUncheckedRoundedIcon from '@mui/icons-material/RadioButtonUncheckedRounded';
import TrackChangesRoundedIcon from '@mui/icons-material/TrackChangesRounded';
import { Box, Button, Divider, IconButton, Stack, Typography } from '@mui/material';
import { visuallyHidden } from '@mui/utils';

import {
  CalendarDay, DataTable, DayStateMark, Delta, HeroCallout, LoadBars, Metric, PageHeader, Panel, PowerProfileThumb, ProfileBand,
  ProgressTrack, RoundAction, StatusList, StatusPill, StatusRow,
} from '@/ui';

import { planMessages } from './messages';

import type { CalendarViewModel } from './calendarModel';
import type { ReactNode } from 'react';

export interface PlanCalendarViewProps {
  model: CalendarViewModel;
  onSelect: (date: string) => void;
  onMonth: (step: -1 | 1) => void;
  /** Marks the plan done (`model.day.completeId`). */
  onComplete: (planId: string) => void;
  /** Opens the day dialog (edit, move, skip, start, adjustments). */
  onOpenDay: () => void;
}

const AHEAD_ICON: Record<CalendarViewModel['ahead'][number]['key'], ReactNode> = {
  load: <TrackChangesRoundedIcon color="primary" />,
  quality: <BoltRoundedIcon color="info" />,
  rest: <RadioButtonUncheckedRoundedIcon />,
};

const labelWithIcon = (icon: ReactNode, label: string) => (
  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25 }}>{icon}{label}</Box>
);

/** Plan → Calendar (mockup `plan-calendar.webp`): week load and season, month grid, the week, the chosen day, the rhythm. Props only. */
export default function PlanCalendarView({ model, onSelect, onMonth, onComplete, onOpenDay }: PlanCalendarViewProps) {
  const t = planMessages.useT();
  const { load, season, week, day, rhythm } = model;
  const hidden = (label: string) => <Box component="span" sx={visuallyHidden}>{label}</Box>;
  return (
    <Stack spacing={3.5}>
      <Box sx={{ display: 'grid', gap: { xs: 3, lg: 5 }, alignItems: 'center', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 460px) minmax(0, 1fr) auto' } }}>
        <PageHeader variant="ruled" eyebrow={t('pageEyebrow')} title={t('calendarTitle')} description={t('calendarLead')} />
        <Box sx={{ display: 'grid', gap: 4, alignItems: 'end', gridTemplateColumns: { xs: '1fr', sm: 'auto minmax(0, 1fr)' } }}>
          <Metric variant="kpi" label={labelWithIcon(<LayersOutlinedIcon />, t('weekLoad'))} value={load.value} unit={` ${t('tssUnit')}`}
            hint={load.delta ? <><Delta tone={load.delta.tone}>{load.delta.text}</Delta> {t('vsPrevWeek')}</> : undefined} />
          <LoadBars bars={load.bars} ariaLabel={load.ariaLabel} height={64} />
        </Box>
        {season ? (
          <Stack direction="row" spacing={5} sx={{ height: '100%' }}>
            <Divider orientation="vertical" flexItem />
            <Metric variant="kpi" label={labelWithIcon(<TrackChangesRoundedIcon />, t('season'))} value={season.title} hint={season.detail} />
          </Stack>
        ) : null}
      </Box>

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))', lg: 'minmax(0, 650fr) minmax(0, 358fr) minmax(0, 404fr)' } }}>
        <Panel sx={{ gridColumn: { md: '1 / -1', lg: 'auto' }, pt: 1.5 }}>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 1.5 }}>
            <IconButton onClick={() => onMonth(-1)} aria-label={t('prevMonthAria')}><ChevronLeftIcon /></IconButton>
            <Typography variant="h4" component="h2" sx={{ minWidth: 150, textAlign: 'center' }}>{model.monthLabel}</Typography>
            <IconButton onClick={() => onMonth(1)} aria-label={t('nextMonthAria')}><ChevronRightIcon /></IconButton>
          </Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 0.25 }}>
            {model.weekdays.map((weekday) => (
              <Typography key={weekday} aria-hidden variant="body2" color="text.secondary" sx={{ textAlign: 'center', pb: 1.5 }}>{weekday}</Typography>
            ))}
            {model.weeks.flat().map((cell) => (
              <CalendarDay key={cell.date} variant="cell" day={cell.day} state={cell.state} today={cell.today} outside={cell.outside}
                selected={cell.selected} ariaLabel={cell.ariaLabel} onClick={() => onSelect(cell.date)} />
            ))}
          </Box>
        </Panel>

        <Panel title={week.title} action={<Typography variant="body2" color="text.secondary">{week.range}</Typography>} sx={{ pt: 2 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', mt: 2.5, mb: 1.5 }}>
            <Typography variant="h3" component="p">{week.tss} <Typography component="span" variant="unit">{t('tssUnit')}</Typography></Typography>
            <Typography variant="h4" component="p">{week.time}</Typography>
            <Typography variant="h4" component="p">{week.km} <Typography component="span" variant="unit">km</Typography></Typography>
          </Stack>
          {week.done != null ? <ProgressTrack value={week.done} tone="info" ariaLabel={t('weekDoneAria', { done: week.done })} /> : null}
          <Box sx={{ mt: 2 }}>
            <DataTable ariaLabel={t('weekListAria')} columns={[
              { key: 'weekday', label: hidden(t('columns.weekday')) },
              { key: 'date', label: hidden(t('columns.date')) },
              { key: 'state', label: hidden(t('columns.state')) },
              { key: 'session', label: hidden(t('columns.session')) },
              { key: 'done', label: hidden(t('columns.done')) },
            ]} rows={week.rows.map((row) => ({
              id: row.date,
              highlight: row.selected,
              onClick: () => onSelect(row.date),
              ariaLabel: row.ariaLabel,
              cells: {
                weekday: <Typography variant="body2" color="text.secondary" component="span">{row.weekday}</Typography>,
                date: <Typography variant="body2" color="text.secondary" component="span">{row.dateLabel}</Typography>,
                state: <DayStateMark state={row.state} />,
                session: (
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h6" component="span" sx={{ display: 'block' }}>{row.title}</Typography>
                    {row.meta ? <Typography variant="caption" color="text.secondary" component="span">{row.meta}</Typography> : null}
                  </Box>
                ),
                done: row.done ? <CheckCircleRoundedIcon color="success" aria-label={t('doneAria')} /> : null,
              },
            }))} />
          </Box>
        </Panel>

        <Panel sx={{ pt: 2.5 }}>
          <HeroCallout
            eyebrow={day.dateLabel}
            title={day.title}
            badge={day.status ? <StatusPill variant="outline" tone={day.status.tone} label={day.status.label} /> : undefined}
            body={day.description ?? undefined}
            facts={day.figures.length ? (
              <Stack spacing={2}>
                {day.summary ? <Typography variant="h4" component="p">{day.summary}</Typography> : null}
                <Stack direction="row" spacing={3} divider={<Divider orientation="vertical" flexItem />}>
                  {day.figures.map((figure) => <Metric key={figure.label} label={figure.label} value={figure.value} size="sm" />)}
                </Stack>
              </Stack>
            ) : undefined}
            visual={day.profile.length ? <PowerProfileThumb segments={day.profile} height={44} ariaLabel={day.title} /> : undefined}
            actions={day.completeId ? (
              <>
                <Button variant="outlined" startIcon={<CheckRoundedIcon />} onClick={() => onComplete(day.completeId!)}>{t('markDone')}</Button>
                <RoundAction variant="outline" size="md" icon={<MoreHorizRoundedIcon />} aria-label={t('openDay')} onClick={onOpenDay} />
              </>
            ) : <Button variant="outlined" onClick={onOpenDay}>{t('openDay')}</Button>}
          />
          {day.rows.length ? (
            <Box sx={{ mt: 2 }}>
              <StatusList>
                {day.rows.map((row) => <StatusRow key={row.label} label={row.label} description={row.description}>{row.value}</StatusRow>)}
              </StatusList>
            </Box>
          ) : null}
        </Panel>
      </Box>

      <Panel sx={{ pt: 2.5 }}>
        <Box sx={{ display: 'grid', gap: 4, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) auto' } }}>
          <Box component="section" aria-label={t('rhythmTitle')} sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={2.5} sx={{ alignItems: 'flex-start' }}>
              <MonitorHeartOutlinedIcon fontSize="large" />
              <Box>
                <Typography variant="h4" component="h2">{t('rhythmTitle')}</Typography>
                <Typography variant="body2" color="text.secondary">{t('rhythmDescription')}</Typography>
                {rhythm.partial.some(Boolean) ? <Typography variant="caption" color="text.secondary">{t('rhythmPartial')}</Typography> : null}
              </Box>
            </Stack>
            <ProfileBand values={rhythm.values} partial={rhythm.partial} markerIndex={rhythm.marker} height={82} ariaLabel={rhythm.ariaLabel} ticks={rhythm.ticks} currentTick={rhythm.current} />
          </Box>
          <Stack direction="row" spacing={4}>
            <Divider orientation="vertical" flexItem />
            <Box component="section" aria-label={t('aheadTitle')} sx={{ minWidth: 300, pt: 1 }}>
              <Typography variant="h4" component="h2">{t('aheadTitle')}</Typography>
              <Stack spacing={2} sx={{ mt: 2.5 }}>
                {model.ahead.map((fact) => (
                  <Stack key={fact.key} direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                    {AHEAD_ICON[fact.key]}
                    <Typography variant="body1">{fact.title}</Typography>
                    {fact.detail ? <Typography variant="body2" color="text.secondary">({fact.detail})</Typography> : null}
                  </Stack>
                ))}
              </Stack>
            </Box>
          </Stack>
        </Box>
      </Panel>
    </Stack>
  );
}
