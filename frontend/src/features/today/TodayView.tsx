import AcUnitRoundedIcon from '@mui/icons-material/AcUnitRounded';
import BarChartRoundedIcon from '@mui/icons-material/BarChartRounded';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import CloudOutlinedIcon from '@mui/icons-material/CloudOutlined';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import EastRoundedIcon from '@mui/icons-material/EastRounded';
import EventOutlinedIcon from '@mui/icons-material/EventOutlined';
import GrainRoundedIcon from '@mui/icons-material/GrainRounded';
import HotelOutlinedIcon from '@mui/icons-material/HotelOutlined';
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import ShowChartRoundedIcon from '@mui/icons-material/ShowChartRounded';
import ThunderstormOutlinedIcon from '@mui/icons-material/ThunderstormOutlined';
import TimelineOutlinedIcon from '@mui/icons-material/TimelineOutlined';
import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import { Box, Button, Divider, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

import type { WeatherIconKind } from '@/constants/weatherIcons';
import {
  Backdrop, Delta, EmptyValue, HeroCallout, HourTile, Metric, PageHeader, Panel, PowerProfileThumb, ProfileBand, ProgressTrack, ReadinessGauge, StatusList,
  StatusPill, StatusRow, WorkoutTile,
} from '@/ui';

import { todayMessages } from './messages';

import type { TodayAction, TodayFigure, TodayListIcon, TodayViewModel } from './types';
import type { ReactNode } from 'react';

export interface TodayViewProps {
  model: TodayViewModel;
  /** The morning check-in panel (interactive, owns its own data). */
  checkIn: ReactNode;
  /** AI explanation of the day; hides itself when switched off. */
  explanation?: ReactNode;
  /** Route drawing of the last ride. */
  route?: ReactNode;
}

const LIST_ICON: Record<TodayListIcon, ReactNode> = {
  recovery: <HotelOutlinedIcon />, load: <LayersOutlinedIcon />, next: <EventOutlinedIcon />, weather: <CloudOutlinedIcon />, forecast: <TimelineOutlinedIcon />, decision: <InsightsOutlinedIcon />,
};
const WEATHER_ICON: Record<WeatherIconKind, ReactNode> = {
  sunny: <WbSunnyOutlinedIcon />, cloud: <CloudOutlinedIcon />, rain: <GrainRoundedIcon />, snow: <AcUnitRoundedIcon />, storm: <ThunderstormOutlinedIcon />,
};

const action = (a: TodayAction, props: Record<string, unknown> = {}) => (a.to
  ? <Button component={RouterLink} to={a.to} {...props}>{a.label}</Button>
  : <Button onClick={a.onClick} {...props}>{a.label}</Button>);

function Figures({ items, variant = 'readout' }: { items: TodayFigure[]; variant?: 'readout' | 'stat' }) {
  return (
    <Stack direction="row" useFlexGap spacing={{ xs: 2, md: 3.5 }} divider={<Divider orientation="vertical" flexItem />} sx={{ flexWrap: 'wrap', rowGap: 2 }}>
      {items.map((f) => <Metric key={f.key} variant={variant} label={f.label} value={f.value} unit={f.unit} hint={f.hint} />)}
    </Stack>
  );
}

/**
 * The Today screen (mockup `today-mix-1-2` + the sections of `today-full`): fixed sections with stable ids
 * (`data-section`), each rendered only when its data is there. Props only — `TodayPage` maps the hooks.
 */
export default function TodayView({ model, checkIn, explanation, route }: TodayViewProps) {
  const t = todayMessages.useT();
  const { readiness, recommendation: rec, state, lastRide, load, weather, nextWorkout } = model;
  return (
    <Stack spacing={{ xs: 4, md: 5 }}>
      {/* lead area over the illustration: header, readiness, recommendation, check-in, state band */}
      <Box sx={{ position: 'relative', mx: { md: -5 }, mt: { md: -4 }, px: { md: 5 }, pt: { md: 3 } }}>
        <Backdrop src={model.backdrop} />
        <Box sx={{ position: 'relative', display: 'grid', alignItems: 'center', gap: { xs: 4, md: 3 }, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', lg: '280px 220px minmax(0, 1fr)', xl: '280px 220px minmax(0, 1fr) 488px' } }}>
          <Box data-section="header" id="today-header" sx={{ alignSelf: 'start' }}>
            <PageHeader variant="scenic" eyebrow={model.dateLabel} title={model.title} description={model.lead} />
          </Box>
          <Box data-section="readiness" id="today-readiness" sx={{ display: 'flex', justifyContent: 'center' }}>
            <ReadinessGauge value={readiness.score} label={readiness.label} emptyLabel={readiness.emptyLabel} size={214}>
              {readiness.verdict ? <StatusPill tone={readiness.verdict.tone} label={readiness.verdict.label} /> : null}
            </ReadinessGauge>
          </Box>
          <Stack direction="row" spacing={3} data-section="recommendation" id="today-recommendation" sx={{ minWidth: 0 }}>
            <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', lg: 'block' } }} />
            <HeroCallout
              eyebrow={rec.eyebrow}
              title={rec.title}
              body={rec.body}
              facts={rec.facts?.length ? <Figures items={rec.facts} /> : undefined}
              visual={rec.profile?.length ? <PowerProfileThumb segments={rec.profile} ariaLabel={rec.profileLabel ?? rec.title} height={48} /> : undefined}
              actions={rec.primary || rec.secondary ? (
                <>
                  {rec.warning ? <StatusPill tone="warning" label={rec.warning} /> : null}
                  {rec.primary ? action(rec.primary, { variant: 'contained', endIcon: <EastRoundedIcon /> }) : null}
                  {rec.secondary ? action(rec.secondary, { variant: 'outlined' }) : null}
                </>
              ) : undefined}
            />
          </Stack>
          <Box data-section="check-in" id="today-check-in" sx={{ gridColumn: { md: 'span 2', lg: '1 / -1', xl: 'auto' }, alignSelf: 'start' }}>{checkIn}</Box>
        </Box>

        {state ? (
          <Box data-section="state" id="today-state" component="section" aria-label={state.title} sx={{ position: 'relative', mt: { xs: 5, md: 7 } }}>
            <Box sx={{ display: 'grid', gap: 3, alignItems: 'center', gridTemplateColumns: { xs: '1fr', lg: '400px minmax(0, 1fr) auto' }, px: { lg: 7 } }}>
              <Stack direction="row" spacing={3.5} sx={{ alignItems: 'center' }}>
                <BarChartRoundedIcon color="primary" fontSize="large" />
                <Box>
                  <Typography variant="h3" component="h2">{state.title}</Typography>
                  <Typography variant="body2" sx={{ mt: 0.5 }}>{state.description}</Typography>
                </Box>
              </Stack>
              <Figures items={state.figures} />
              {state.verdict ? <Box><StatusPill variant="outline" tone={state.verdict.tone} label={state.verdict.label} /></Box> : null}
            </Box>
            {state.trendLabel ? <Box sx={{ mt: 1 }}><ProfileBand values={state.trend} markerIndex={state.trend.length > 1 ? Math.round(state.trend.length * 0.62) : undefined} height={86} ariaLabel={state.trendLabel} /></Box> : null}
          </Box>
        ) : null}
      </Box>

      {explanation}

      <Divider />

      {/* last ride + the day's list */}
      <Box sx={{ display: 'grid', gap: { xs: 4, lg: 5 }, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 600px' }, px: { lg: 3 } }}>
        {lastRide ? (
          <Box data-section="last-ride" id="today-last-ride" component="section" aria-label={lastRide.eyebrow}
            sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) 220px' }, alignItems: 'center' }}>
            <Stack spacing={2.5}>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                <DirectionsBikeOutlinedIcon />
                <Typography variant="h4" component="h2">{lastRide.eyebrow}</Typography>
              </Stack>
              <Typography variant="display" component="p">{lastRide.title}</Typography>
              <Figures items={lastRide.figures} variant="stat" />
              <Box>{action(lastRide.details, { variant: 'text', endIcon: <EastRoundedIcon /> })}</Box>
            </Stack>
            {route ? <Box sx={{ height: 200 }}>{route}</Box> : null}
          </Box>
        ) : <Box />}
        {model.list.length ? (
          <Box data-section="list" id="today-list">
            <StatusList ariaLabel={t('todayList')}>
              {model.list.map((row) => <StatusRow key={row.key} icon={LIST_ICON[row.icon]} label={row.label} to={row.to}
                description={row.items ? <>{row.description}{row.items.map((item) => <Box key={item} component="span" sx={{ display: 'block', mt: 0.5 }}>• {item}</Box>)}</> : row.description}>
                {row.progress != null ? (
                  <Box sx={{ width: 250 }}><Typography variant="body2">{row.value}</Typography><ProgressTrack value={row.progress} ariaLabel={row.label} /></Box>
                ) : row.value === undefined ? null : row.value === null ? <EmptyValue label={t('lastActivity.noValue')} /> : <Typography variant="body2">{row.value}</Typography>}
              </StatusRow>)}
            </StatusList>
          </Box>
        ) : null}
      </Box>

      {/* the today-full sections: load, next workout, weather */}
      {load || nextWorkout || weather ? (
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' } }}>
          {load ? (
            <Panel title={load.title} icon={<ShowChartRoundedIcon />} iconTone="primary"
              action={load.verdict ? <StatusPill tone={load.verdict.tone} label={load.verdict.label} /> : undefined}>
              <Box data-section="load" id="today-load" sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', mt: 1.5 }}>
                {load.figures.map((f) => (
                  <Metric key={f.key} variant="kpi" label={f.label} value={f.value}
                    badge={f.delta ? <Delta tone={f.deltaTone}>{f.delta}</Delta> : undefined} />
                ))}
              </Box>
            </Panel>
          ) : null}
          {nextWorkout ? (
            <Panel title={nextWorkout.title} description={nextWorkout.date} icon={<CalendarMonthOutlinedIcon />}>
              <Box data-section="next-workout" id="today-next-workout">
                <WorkoutTile title={nextWorkout.name} meta={nextWorkout.meta} segments={nextWorkout.profile} to={nextWorkout.to} />
              </Box>
            </Panel>
          ) : null}
          {weather ? (
            <Panel title={weather.title} icon={<CloudOutlinedIcon />}>
              <Box data-section="weather" id="today-weather">
                <Typography variant="body2">{weather.windowLabel}</Typography>
                <Typography variant="h2" component="p">{weather.window}</Typography>
                {weather.summary ? <Typography variant="body2" sx={{ mt: 0.5 }}>{weather.summary}</Typography> : null}
                {/* focusable, so the hours scroll with the keyboard too */}
                <Stack direction="row" role="group" aria-label={weather.windowLabel} tabIndex={0} sx={{ mt: 2, justifyContent: 'space-between', overflowX: 'auto' }}>
                  {weather.hours.map((h) => <HourTile key={h.hour} {...h} icon={WEATHER_ICON[h.icon]} />)}
                </Stack>
              </Box>
            </Panel>
          ) : null}
        </Box>
      ) : null}
    </Stack>
  );
}
