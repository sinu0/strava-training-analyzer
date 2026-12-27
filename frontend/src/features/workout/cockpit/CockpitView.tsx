import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import DirectionsBikeOutlinedIcon from '@mui/icons-material/DirectionsBikeOutlined';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LayersOutlinedIcon from '@mui/icons-material/LayersOutlined';
import LoopRoundedIcon from '@mui/icons-material/LoopRounded';
import MovieOutlinedIcon from '@mui/icons-material/MovieOutlined';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PictureInPictureAltRoundedIcon from '@mui/icons-material/PictureInPictureAltRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded';
import RouteOutlinedIcon from '@mui/icons-material/RouteOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import ShowChartRoundedIcon from '@mui/icons-material/ShowChartRounded';
import SkipNextRoundedIcon from '@mui/icons-material/SkipNextRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import WifiOffRoundedIcon from '@mui/icons-material/WifiOffRounded';
import { Alert, Box, Button, Divider, IconButton, Slider, Stack, Tooltip, Typography, useMediaQuery, type Theme } from '@mui/material';
import { useId, type ReactNode } from 'react';

import {
  Panel, PlayerReadout, PlayerStep, PowerProfileThumb, RoundAction, StatusList, StatusPill, StatusRow, StepList, ToggleGroup,
} from '@/ui';

import { cockpitMessages } from './messages';

import type { CockpitViewModel } from './cockpitModel';
import type { FloatingHudControl } from './media/floatingHud';
import type { ControlMode } from '../devices/trainerSession';

/** Phone on the handlebar in landscape: wide but short, below the `md` breakpoint. */
const SHORT_LANDSCAPE = '@media (orientation: landscape) and (max-height: 520px)';
/** One press of the heart-rate ± buttons. */
const HR_STEP_BPM = 2;
const PROFILE_TICKS = [125, 100, 75, 50, 25].map((level) => ({ level, label: `${level}%` }));
const STAT_ICON = { time: <TimerOutlinedIcon />, distance: <RouteOutlinedIcon />, work: <BoltRoundedIcon />, tss: <LayersOutlinedIcon /> };
const CUE_ICON: Record<string, ReactNode> = { 'power-up': <ArrowUpwardRoundedIcon />, 'power-down': <ArrowDownwardRoundedIcon /> };

export interface CockpitViewProps {
  model: CockpitViewModel;
  /** Device pairing sheet (owns the trainer session). */
  sheet?: ReactNode;
  /** Route picker, profile and map, shown in route mode. */
  routePanel?: ReactNode;
  onBack(): void;
  onOpenDevices(): void;
  /** Opens the media mode; no button without it. */
  onOpenMedia?(): void;
  /** Floating window with power, heart rate and target over other apps; no button when the browser cannot do it. */
  floating?: FloatingHudControl;
  onTogglePause(): void;
  onPrevious(): void;
  onSkip(): void;
  onIntensity(delta: number): void;
  onAbort(): void;
  onMode(mode: ControlMode): void;
  /** Moves the heart-rate target by this many bpm. */
  onHrTarget(deltaBpm: number): void;
  onResistance(percent: number): void;
}

/**
 * The trainer cockpit (mockup `workout-player`): a slim bar with the workout and device state, the live numbers and session
 * totals, the current step beside the plan, trainer control, the profile with the playhead and the transport controls.
 * Fullscreen, read from 1–2 m. Props only — `TrainerCockpit` maps the runner and the trainer session.
 */
export default function CockpitView({
  model, sheet, routePanel, onBack, onOpenDevices, onOpenMedia, floating, onTogglePause, onPrevious, onSkip, onIntensity, onAbort, onMode, onHrTarget, onResistance,
}: CockpitViewProps) {
  const t = cockpitMessages.useT();
  const resistanceId = useId();
  const profileId = useId();
  const { live, step, control, dock } = model;
  const pause = dock.paused ? t('controlDock.resume') : t('controlDock.pause');
  // a free ride is one open step: no profile to draw and no time left to show
  const timed = model.profile.segments.length > 0;
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('sm'));

  return (
    // Fixed-height frame: the bar on top, the body scrolls, the controls sit below it and never cover content.
    <Box sx={{ height: '100dvh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <Box component="header" sx={{ flexShrink: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 1, px: { xs: 2, md: 3.5 }, py: 1.75 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0, flex: 1 }}>
          <IconButton aria-label={t('trainerCockpit.back')} onClick={onBack} edge="start"><ArrowBackRoundedIcon /></IconButton>
          <Typography variant="h3" component="p" noWrap>{model.title}</Typography>
        </Stack>
        {/* phones: the chips take their own row under the title and the settings button */}
        <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: { md: 'flex-end' }, order: { xs: 3, md: 0 }, flexBasis: { xs: '100%', md: 'auto' } }}>
          {model.status.map((s) => <StatusPill key={s.key} tone={s.tone} title={s.hint} icon={s.key === 'offline' ? <WifiOffRoundedIcon /> : undefined} label={s.label} />)}
          {model.devices.map((d) => (
            <StatusPill key={d.key} tone={d.tone} icon={d.kind === 'trainer' ? <DirectionsBikeOutlinedIcon /> : d.kind === 'powerMeter' ? <BoltRoundedIcon /> : <FavoriteRoundedIcon />} label={d.label} />
          ))}
          {model.recording ? <StatusPill variant="solid" tone="error" icon={<FiberManualRecordIcon />} label={t('deviceBar.rec')} /> : null}
        </Stack>
        {floating?.supported ? <RoundAction variant={floating.active ? 'accent' : 'outline'} size="md" aria-label={floating.active ? t('media.floatingClose') : t('media.floating')} icon={<PictureInPictureAltRoundedIcon />} onClick={() => void floating.toggle()} /> : null}
        {onOpenMedia ? <RoundAction variant="outline" size="md" aria-label={t('media.open')} icon={<MovieOutlinedIcon />} onClick={onOpenMedia} /> : null}
        <RoundAction variant="outline" size="md" aria-label={t('deviceBar.devicesButton')} icon={<SettingsOutlinedIcon />} onClick={onOpenDevices} />
      </Box>
      <Divider />

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: { xs: 2, md: 3.5 }, pt: { xs: 2, md: 3 }, pb: 1 }}>
        {floating?.error ? <Alert severity="warning" sx={{ mb: 2 }}>{t('media.floatingFailed', { reason: floating.error })}</Alert> : null}
        {model.noDevices ? (
          <Alert severity="info" sx={{ mb: 2 }}
            action={<Button color="inherit" size="small" onClick={onOpenDevices}>{t('trainerCockpit.connect')}</Button>}>
            {t('trainerCockpit.noDevices')}
          </Alert>
        ) : null}
        {model.controlError ? <Alert severity="warning" sx={{ mb: 2 }}>{model.controlError}</Alert> : null}

        <Box sx={{
          display: 'grid', columnGap: 4, rowGap: { xs: 3, md: 2.5 },
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(280px, 0.37fr)' },
          gridTemplateAreas: { xs: '"live" "stats" "step" "control" "plan" "profile"', md: '"live stats" "step plan" "control plan" "profile profile"' },
          [SHORT_LANDSCAPE]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridTemplateAreas: '"live step" "control control" "profile profile" "stats plan"' },
        }}>
          <Box component="section" aria-label={t('liveMetrics.ariaLabel')} sx={{
            // on md the readouts reach over the column gap up to the divider of the session totals
            gridArea: 'live', display: 'grid', alignItems: 'center', rowGap: 2.5, minWidth: 0, mr: { md: -7 },
            gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'minmax(0, 0.9fr) auto minmax(0, 1.15fr) auto minmax(0, 0.95fr)' },
            gridTemplateAreas: { xs: '"power power" "cadence hr"', md: '"cadence d1 power d2 hr"' },
            [SHORT_LANDSCAPE]: { mr: 0, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridTemplateAreas: '"power power" "cadence hr"' },
          }}>
            <Box sx={{ gridArea: 'cadence', justifySelf: 'center' }}>
              <PlayerReadout size="hud" icon={<LoopRoundedIcon />} label={t('liveMetrics.cadence')} value={live.cadence.value} unit="rpm" hint={live.cadence.hint} />
            </Box>
            <Divider orientation="vertical" sx={{ gridArea: 'd1', height: 130, display: { xs: 'none', md: 'block' }, [SHORT_LANDSCAPE]: { display: 'none' } }} />
            <Box sx={{ gridArea: 'power', justifySelf: 'center' }}>
              <PlayerReadout size="hud" emphasis="primary" tone={live.power.tone} icon={<BoltRoundedIcon />} label={t('liveMetrics.power')} value={live.power.value} unit="W"
                hint={(
                  <Stack spacing={1} sx={{ alignItems: 'center' }}>
                    {live.power.target ? <StatusPill variant="outline" tone={live.power.target.tone} label={live.power.target.label} /> : null}
                    <Box role="status" aria-live="polite" sx={{ '&:empty': { display: 'none' } }}>
                      {model.cue ? <StatusPill variant="solid" tone={model.cue.tone} icon={CUE_ICON[model.cue.key] ?? <LoopRoundedIcon />} label={model.cue.text} /> : null}
                    </Box>
                  </Stack>
                )} />
            </Box>
            <Divider orientation="vertical" sx={{ gridArea: 'd2', height: 130, display: { xs: 'none', md: 'block' }, [SHORT_LANDSCAPE]: { display: 'none' } }} />
            <Box sx={{ gridArea: 'hr', justifySelf: 'center' }}>
              <PlayerReadout size="hud" tone={live.heartRate.tone} icon={<FavoriteRoundedIcon />} label={t('liveMetrics.heartRate')} value={live.heartRate.value} unit="bpm" hint={live.heartRate.hint} />
            </Box>
          </Box>

          <Stack direction="row" spacing={{ xs: 0, md: 6 }} sx={{ gridArea: 'stats', alignSelf: 'start', alignItems: 'center', minWidth: 0, pl: { md: 3 }, pr: { md: 5 } }}>
            <Divider orientation="vertical" sx={{ height: 130, display: { xs: 'none', md: 'block' } }} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <StatusList variant="plain" ariaLabel={t('sessionStats.ariaLabel')}>
                {model.stats.map((s) => (
                  <StatusRow key={s.key} icon={STAT_ICON[s.key]} label={s.label}>
                    <Typography variant="h4" component="span">{s.value}</Typography>
                    {s.unit ? <Typography variant="h4" component="span" color="text.secondary" sx={{ ml: 0.75 }}>{s.unit}</Typography> : null}
                  </StatusRow>
                ))}
              </StatusList>
            </Box>
          </Stack>

          <Box component="section" aria-label={t('stepCard.ariaLabel')} sx={{ gridArea: 'step', minWidth: 0 }}>
            <PlayerStep
              chips={(
                <>
                  <StatusPill variant="outline" label={step.count} />
                  <StatusPill variant="outline" tone="primary" label={step.zone} />
                </>
              )}
              title={step.title}
              duration={step.duration}
              target={step.watts}
              unit={step.watts !== '—' ? 'W' : undefined}
              countdown={step.countdown}
              countdownLabel={step.countdownLabel}
              progress={step.progress}
              progressLabel={t('stepCard.progressAria')}
              scale={step.scale}
              next={step.next}
              aside={step.summary}
              note={step.note}
              flash={step.flash}
            />
          </Box>

          <Box component="section" aria-label={t('controlMode.title')} sx={{ gridArea: 'control', minWidth: 0, pl: { md: 2.5 } }}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={{ xs: 1.5, md: 5 }} sx={{ alignItems: { md: 'center' } }}>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexShrink: 0 }}>
                <TuneRoundedIcon />
                <Typography variant="h4" component="h2">{t('controlMode.title')}</Typography>
              </Stack>
              <Box sx={{ flexShrink: 0 }}>
                <ToggleGroup variant="segmented" ariaLabel={t('controlMode.ariaLabel')} value={control.mode}
                  onChange={(value) => { if (value !== control.mode) onMode(value as ControlMode); }}
                  items={[
                    { value: 'erg', label: t('deviceSheet.capabilities.erg'), disabled: !control.canErg },
                    { value: 'resistance', label: t('controlMode.resistance'), disabled: !control.canResistance },
                    { value: 'hr', label: t('controlMode.hr'), disabled: !control.canHr },
                    { value: 'route', label: t('controlMode.route'), disabled: !control.canRoute },
                    { value: 'free', label: t('controlMode.free') },
                  ]} />
              </Box>
              <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', flex: 1, minWidth: 0 }}>
                <InfoOutlinedIcon color="info" fontSize="small" />
                <Typography variant="body2">{control.hint}</Typography>
              </Stack>
              {control.ergBadge ? <Box sx={{ flexShrink: 0 }}><StatusPill size="sm" tone="primary" variant="outline" dot label={control.ergBadge} /></Box> : null}
            </Stack>
            {control.mode === 'resistance' ? (
              <Box sx={{ maxWidth: 420, mt: 1.5 }}>
                <Typography id={resistanceId} variant="caption" component="p">{control.resistanceLabel}</Typography>
                <Slider value={control.resistancePct} min={0} max={100} step={5} onChange={(_, value) => onResistance(value as number)} aria-labelledby={resistanceId} />
              </Box>
            ) : null}
            {control.mode === 'hr' ? (
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mt: 1.5 }}>
                <RoundAction aria-label={t('controlMode.hrDown')} variant="bubble" size="md" icon={<RemoveRoundedIcon />} onClick={() => onHrTarget(-HR_STEP_BPM)} />
                <Typography variant="h4" component="p" aria-live="polite">{control.hrTargetLabel}</Typography>
                <RoundAction aria-label={t('controlMode.hrUp')} variant="bubble" size="md" icon={<AddRoundedIcon />} onClick={() => onHrTarget(HR_STEP_BPM)} />
              </Stack>
            ) : null}
            {control.mode === 'route' ? routePanel : null}
          </Box>

          <Panel title={t('intervalList.title')} action={timed ? <Typography variant="body2" component="span">{model.plan.remaining}</Typography> : undefined}
            sx={{ gridArea: 'plan', alignSelf: 'start', minWidth: 0 }}>
            <StepList items={model.plan.steps} ariaLabel={t('intervalList.ariaLabel')} sx={{ maxHeight: { md: 320 } }} />
          </Panel>

          {timed ? <Box component="section" aria-labelledby={profileId} sx={{ gridArea: 'profile', minWidth: 0 }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', justifyContent: 'flex-end', mb: { xs: 0.5, md: -1.5 }, pr: 1 }}>
              <ShowChartRoundedIcon />
              <Typography id={profileId} variant="h4" component="h2">{t('trainerCockpit.trainingProfile')}</Typography>
            </Stack>
            <Box sx={{ pr: { md: 5 } }}>
              <PowerProfileThumb segments={model.profile.segments} ariaLabel={`${t('trainerCockpit.trainingProfile')}: ${model.title}`} height={120}
                max={130} ticks={PROFILE_TICKS} progress={model.profile.progress} trace={model.profile.trace} />
            </Box>
          </Box> : null}
        </Box>
      </Box>

      <Box component="nav" aria-label={t('controlDock.nav')} sx={{ flexShrink: 0, px: 2, pt: 1, pb: 'calc(16px + env(safe-area-inset-bottom))' }}>
        <Stack direction="row" spacing={{ xs: 1, sm: 2.5 }} useFlexGap sx={{ alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', rowGap: 1 }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <RoundAction aria-label={t('controlDock.intensityDown')} variant="bubble" size="lg" icon={<RemoveRoundedIcon />} onClick={() => onIntensity(-5)} />
            <Typography variant="h3" component="span" sx={{ minWidth: 64, textAlign: 'center' }}>{dock.intensity}</Typography>
            <RoundAction aria-label={t('controlDock.intensityUp')} variant="bubble" size="lg" icon={<AddRoundedIcon />} onClick={() => onIntensity(5)} />
          </Stack>
          <Stack direction="row" spacing={{ xs: 1.5, sm: 2.5 }} sx={{ alignItems: 'center' }}>
            <Tooltip title={t('controlDock.repeatTooltip')}><span><RoundAction aria-label={t('controlDock.repeat')} variant="bubble" size="lg" icon={<ReplayRoundedIcon />} onClick={onPrevious} /></span></Tooltip>
            <Tooltip title={t('controlDock.spaceTooltip')}>
              <span><RoundAction aria-label={pause} variant="accent" size={wide ? 'xxl' : 'xl'} icon={dock.paused ? <PlayArrowRoundedIcon /> : <PauseRoundedIcon />} onClick={onTogglePause} /></span>
            </Tooltip>
            <Tooltip title={dock.lapStep ? t('controlDock.lapTooltip') : t('controlDock.skipTooltip')}>
              <span><RoundAction aria-label={dock.lapStep ? t('controlDock.lapNext') : t('controlDock.skip')} variant="bubble" size="lg" icon={<SkipNextRoundedIcon />} onClick={onSkip} /></span>
            </Tooltip>
          </Stack>
          <Button color="error" size="large" startIcon={<StopRoundedIcon />} onClick={onAbort}>{t('controlDock.finish')}</Button>
        </Stack>
      </Box>

      {sheet}
    </Box>
  );
}
