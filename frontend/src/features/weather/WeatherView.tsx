import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import EastRoundedIcon from '@mui/icons-material/EastRounded';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import TuneIcon from '@mui/icons-material/Tune';
import { Box, Button, Collapse, Divider, Stack, Typography } from '@mui/material';
import { useState, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';

import WeatherConditionIcon from '@/features/weather/components/WeatherConditionIcon';
import {
  Backdrop, EmptyValue, HeroCallout, HourTile, Metric, PageHeader, Panel, ProgressTrack, ReadinessGauge, RoundAction, StatusList, StatusPill, StatusRow,
} from '@/ui';

import { weatherMessages } from './messages';

import type { WeatherViewModel } from './weatherModel';

// shortcut: the old home weather photo as the scenic backdrop; swap for a dedicated illustration when one is drawn
export const WEATHER_BACKDROP = '/illustrations/home-weather.jpg';
/** The route planner with the weather layer (a separate screen; this one only links to it). */
export const PLANNER_WITH_WEATHER = '/routes?showWeather=1';

export interface WeatherViewProps {
  model: WeatherViewModel;
  /** Interactive point map (Leaflet), owned by the page. */
  map: ReactNode;
  /** Scoring-profile controls, shown collapsed at the end. */
  algorithm: ReactNode;
  /** Opens the saved-location menu at the clicked button. */
  onManageLocations: (anchor: HTMLElement) => void;
  onRefresh: () => void;
  refreshing?: boolean;
  /** Saves the picked map point as a location. */
  onSaveLocation: () => void;
}

/**
 * The weather studio on the Today hero + list pattern: scenic header with the ride decision, the outdoor score gauge, the
 * best window with the planner link; then today hour by hour, the point map beside the week list and the scoring profile.
 * Stable section ids (`data-section`). Props only — `WeatherPage` maps the hooks.
 */
export default function WeatherView({ model, map, algorithm, onManageLocations, onRefresh, refreshing = false, onSaveLocation }: WeatherViewProps) {
  const t = weatherMessages.useT();
  const [algorithmOpen, setAlgorithmOpen] = useState(false);
  const { current, decision } = model;
  const loading = <Typography color="text.secondary">{t('page.loadingForecast')}</Typography>;

  return (
    <Stack spacing={{ xs: 4, md: 5 }}>
      <Box sx={{ position: 'relative', mx: { md: -5 }, mt: { md: -4 }, px: { md: 5 }, pt: { md: 3 }, pb: { md: 2 } }}>
        <Backdrop src={WEATHER_BACKDROP} />
        <Box sx={{ position: 'relative', display: 'grid', alignItems: 'center', gap: { xs: 4, md: 3 }, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '1fr 1fr', lg: '320px 220px minmax(0, 1fr)' } }}>
          <Box data-section="header" sx={{ alignSelf: 'start', minWidth: 0 }}>
            <PageHeader variant="scenic" eyebrow={model.eyebrow} title={model.title} description={model.lead} actions={(
              <>
                <RoundAction variant="outline" size="md" aria-label={t('widgetHeader.manageLocations')} icon={<PlaceOutlinedIcon />}
                  onClick={(event) => onManageLocations(event.currentTarget)} />
                <RoundAction variant="outline" size="md" aria-label={t('page.refreshTooltip')} icon={<RefreshIcon />} onClick={onRefresh} disabled={refreshing} />
              </>
            )} />
          </Box>
          {current && decision ? (
            <>
              <Box data-section="score" sx={{ display: 'flex', justifyContent: 'center' }}>
                <ReadinessGauge value={current.score} label={t('page.outdoorScore')} emptyLabel={t('page.loadingFullAnalysis')} size={214} unit="" />
              </Box>
              <Stack direction="row" spacing={3} data-section="decision" sx={{ minWidth: 0, gridColumn: { md: '1 / -1', lg: 'auto' } }}>
                <Divider orientation="vertical" flexItem sx={{ display: { xs: 'none', lg: 'block' } }} />
                <HeroCallout
                  eyebrow={t('page.decisionTitle')}
                  title={decision.title}
                  body={decision.body}
                  facts={(
                    <Stack spacing={1.5}>
                      <Stack direction="row" spacing={{ xs: 2, md: 3.5 }} divider={<Divider orientation="vertical" flexItem />} sx={{ flexWrap: 'wrap', rowGap: 2, alignItems: 'center' }}>
                        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                          <WeatherConditionIcon code={current.code} size={40} alt="" />
                          <Metric variant="readout" label={current.description} value={current.temperature} />
                        </Stack>
                        {current.figures.map((f) => <Metric key={f.key} variant="readout" label={f.label} value={f.value} unit={f.unit} />)}
                      </Stack>
                      {decision.warnings.length ? (
                        // whole sentences: they wrap instead of ending in "…" on a phone
                        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, '& > span': { whiteSpace: 'normal' } }}>
                          {decision.warnings.map((warning) => <StatusPill key={warning} label={warning} tone="warning" variant="outline" size="sm" />)}
                        </Stack>
                      ) : null}
                    </Stack>
                  )}
                  actions={(
                    <Button component={RouterLink} to={PLANNER_WITH_WEATHER} variant="contained" endIcon={<EastRoundedIcon />}>
                      {t('page.openPlannerWithWeather')}
                    </Button>
                  )}
                />
              </Stack>
            </>
          ) : <Typography color="text.secondary" sx={{ gridColumn: { lg: 'span 2' } }}>{t('page.loadingFullAnalysis')}</Typography>}
        </Box>
      </Box>

      <Box data-section="hours">
        <Panel title={t('page.hourlyTitle')} icon={<ScheduleOutlinedIcon />} iconTone="primary">
          {model.hours ? (
            <Box role="list" tabIndex={0} aria-label={t('forecastViews.hourlyLabel')} sx={{ display: 'flex', gap: 0.5, overflowX: 'auto', pb: 1 }}>
              {model.hours.map((h) => (
                <Box role="listitem" key={h.hour} sx={{ flex: '1 0 auto', display: 'flex', justifyContent: 'center' }}>
                  <HourTile hour={h.hour} icon={<WeatherConditionIcon code={h.code} size={22} alt="" />} value={h.temperature} score={h.score}
                    caption={h.wind} selected={h.best} ariaLabel={h.ariaLabel} />
                </Box>
              ))}
            </Box>
          ) : loading}
        </Panel>
      </Box>

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 7fr) minmax(0, 5fr)' }, alignItems: 'start' }}>
        <Box data-section="point" sx={{ minWidth: 0 }}>
          <Panel title={t('page.focusPointTitle')} description={t('page.focusPointSubtitle')} icon={<MapOutlinedIcon />}>
            {map}
            <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1.5, mt: 1.5, alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
              <Typography variant="body2" color="text.secondary" sx={{ minWidth: 0 }}>{model.pointLine}</Typography>
              <Button variant="outlined" startIcon={<PlaceOutlinedIcon />} sx={{ flexShrink: 0 }} onClick={onSaveLocation}>{t('page.saveAsLocation')}</Button>
            </Stack>
          </Panel>
        </Box>
        <Box data-section="week" sx={{ minWidth: 0 }}>
          <Panel title={t('page.weekTitle')} icon={<CalendarMonthOutlinedIcon />}>
            {model.week ? (
              <StatusList ariaLabel={t('forecastViews.week')}>
                {model.week.map((d) => (
                  <StatusRow key={d.date} icon={d.code != null ? <WeatherConditionIcon code={d.code} size={22} alt="" /> : undefined} label={d.label} description={d.description}>
                    <Stack spacing={0.5} sx={{ alignItems: 'flex-end', minWidth: 96 }}>
                      {d.window ? <Typography variant="subtitle2" sx={{ fontVariantNumeric: 'tabular-nums' }}>{d.window}</Typography>
                        : <EmptyValue label={t('forecastViews.noWindow')} showLabel />}
                      <Box sx={{ width: 96 }}><ProgressTrack value={d.score} size="xs" ariaLabel={d.scoreLabel} /></Box>
                    </Stack>
                  </StatusRow>
                ))}
              </StatusList>
            ) : loading}
          </Panel>
        </Box>
      </Box>

      <Box data-section="algorithm">
        <Button variant="text" startIcon={<TuneIcon />} endIcon={algorithmOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          aria-expanded={algorithmOpen} aria-controls="weather-algorithm" onClick={() => setAlgorithmOpen((open) => !open)}>
          {t('page.algorithmTitle')}
        </Button>
        <Typography variant="body2" color="text.secondary" sx={{ ml: 1 }}>{t('page.algorithmSubtitle')}</Typography>
        <Collapse in={algorithmOpen} id="weather-algorithm">
          <Box sx={{ mt: 2.5, maxWidth: 1000 }}>{algorithm}</Box>
        </Collapse>
      </Box>
    </Stack>
  );
}
