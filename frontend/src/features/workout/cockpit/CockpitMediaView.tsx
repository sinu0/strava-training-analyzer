import AddRoundedIcon from '@mui/icons-material/AddRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import FullscreenExitRoundedIcon from '@mui/icons-material/FullscreenExitRounded';
import FullscreenRoundedIcon from '@mui/icons-material/FullscreenRounded';
import LoopRoundedIcon from '@mui/icons-material/LoopRounded';
import MovieOutlinedIcon from '@mui/icons-material/MovieOutlined';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PictureInPictureAltRoundedIcon from '@mui/icons-material/PictureInPictureAltRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import SkipNextRoundedIcon from '@mui/icons-material/SkipNextRounded';
import { Alert, Box, Stack, Typography } from '@mui/material';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

import { HudOverlay, HudStrip, PlayerReadout, PowerProfileThumb, RoundAction, StatusPill, StepProgress } from '@/ui';

import { cockpitMessages } from './messages';

import type { CockpitViewModel } from './cockpitModel';
import type { FloatingHudControl } from './media/floatingHud';

/** Phone on the handlebar in landscape (also a half-width split window): the overlay sits as a column on the right. */
const SHORT_LANDSCAPE = '@media (orientation: landscape) and (max-height: 520px)';
/** The overlay folds into the strip after this long without a touch on it (touches inside the media never reach the page). */
export const OVERLAY_HIDE_MS = 6_000;

export interface CockpitMediaViewProps {
  model: CockpitViewModel;
  /** The media area (`MediaDock`); nothing of the band overlaps it. */
  media: ReactNode;
  /** Device pairing sheet. */
  sheet?: ReactNode;
  fullscreen: { active: boolean; onToggle(): void };
  floating?: FloatingHudControl;
  onLeaveMedia(): void;
  onOpenDevices(): void;
  onTogglePause(): void;
  onSkip(): void;
  onIntensity(delta: number): void;
}

/**
 * Media mode of the trainer cockpit: the content fills the screen and the ride sits on a translucent overlay over it — power
 * with target, step countdown, next, HR, cadence, time, a thin profile and the transport controls. Without a touch on it the
 * overlay folds into a slim strip (power, target, HR, countdown); a tap on the strip opens it again. Props only; works from
 * ~360 px wide so it fits one half of Android split screen.
 */
export default function CockpitMediaView({ model, media, sheet, fullscreen, floating, onLeaveMedia, onOpenDevices, onTogglePause, onSkip, onIntensity }: CockpitMediaViewProps) {
  const t = cockpitMessages.useT();
  const { live, step, dock, stats } = model;
  const time = stats.find((s) => s.key === 'time');
  const [expanded, setExpanded] = useState(true);
  const [touchedAt, setTouchedAt] = useState(() => Date.now());
  const touch = useCallback(() => { setExpanded(true); setTouchedAt(Date.now()); }, []);
  // stays open while paused or with a warning: those need the rider's attention
  const holdOpen = dock.paused || Boolean(model.controlError) || Boolean(floating?.error);
  useEffect(() => {
    if (!expanded || holdOpen) return;
    const timer = window.setTimeout(() => setExpanded(false), OVERLAY_HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [expanded, holdOpen, touchedAt]);

  return (
    <Box sx={{ position: 'relative', height: '100dvh', overflow: 'hidden' }}>
      <Box component="section" aria-label={t('media.frameTitle')} sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
        {media}
      </Box>
      {expanded || holdOpen ? (
        <HudOverlay aria-label={t('media.band')} onPointerDown={touch} sx={{
          left: 0, right: 0, bottom: 0, maxHeight: '70%', overflowY: 'auto',
          px: 1.5, pt: 1, pb: 'calc(8px + env(safe-area-inset-bottom))',
          [SHORT_LANDSCAPE]: { left: 'auto', top: 0, width: 'min(46%, 340px)', maxHeight: 'none' },
        }}>
        {model.controlError ? <Alert severity="warning" sx={{ mb: 1 }}>{model.controlError}</Alert> : null}
        {floating?.error ? <Alert severity="warning" sx={{ mb: 1 }}>{t('media.floatingFailed', { reason: floating.error })}</Alert> : null}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 0.8fr)', columnGap: 1.5, alignItems: 'center' }}>
          <PlayerReadout emphasis="primary" tone={live.power.tone} icon={<BoltRoundedIcon />} label={t('liveMetrics.power')} value={live.power.value} unit="W"
            hint={live.power.target ? <StatusPill size="sm" variant="outline" tone={live.power.target.tone} label={live.power.target.label} /> : undefined} />
          <Stack spacing={0.5}>
            <PlayerReadout tone={live.heartRate.tone} icon={<FavoriteRoundedIcon />} label={t('liveMetrics.heartRate')} value={live.heartRate.value} />
            <PlayerReadout icon={<LoopRoundedIcon />} label={t('liveMetrics.cadence')} value={live.cadence.value} />
          </Stack>
        </Box>
        <Box role="status" aria-live="polite" sx={{ '&:empty': { display: 'none' }, mt: 0.5 }}>
          {model.cue ? <StatusPill size="sm" variant="solid" tone={model.cue.tone} label={model.cue.text} /> : null}
        </Box>
        <Box sx={{ mt: 1 }}>
          <StepProgress step={`${step.count} · ${step.zone}`} title={step.title} remainingLabel={step.countdownLabel} remaining={step.countdown}
            progress={step.progress} ariaLabel={t('stepCard.progressAria')} />
        </Box>
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', mt: 0.75 }}>
          <Typography variant="body2" noWrap sx={{ minWidth: 0 }}>{step.next}</Typography>
          {time ? <Typography variant="body2" noWrap sx={{ flexShrink: 0 }}>{t('media.elapsedRemaining', { elapsed: `${time.value} ${time.unit ?? ''}`.trim(), remaining: model.plan.remaining })}</Typography> : null}
        </Stack>
        <Box sx={{ mt: 0.5 }}>
          <PowerProfileThumb segments={model.profile.segments} ariaLabel={`${t('trainerCockpit.trainingProfile')}: ${model.title}`} height={36}
            max={130} progress={model.profile.progress} trace={model.profile.trace} />
        </Box>
        <Stack component="nav" aria-label={t('controlDock.nav')} direction="row" useFlexGap spacing={1} sx={{ alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', mt: 1 }}>
          <RoundAction aria-label={t('controlDock.intensityDown')} variant="bubble" size="md" icon={<RemoveRoundedIcon />} onClick={() => onIntensity(-5)} />
          <Typography variant="h4" component="span" sx={{ minWidth: 44, textAlign: 'center' }}>{dock.intensity}</Typography>
          <RoundAction aria-label={t('controlDock.intensityUp')} variant="bubble" size="md" icon={<AddRoundedIcon />} onClick={() => onIntensity(5)} />
          <RoundAction aria-label={dock.paused ? t('controlDock.resume') : t('controlDock.pause')} variant="accent" size="lg" icon={dock.paused ? <PlayArrowRoundedIcon /> : <PauseRoundedIcon />} onClick={onTogglePause} />
          <RoundAction aria-label={dock.lapStep ? t('controlDock.lapNext') : t('controlDock.skip')} variant="bubble" size="md" icon={<SkipNextRoundedIcon />} onClick={onSkip} />
          <RoundAction aria-label={t('deviceBar.devicesButton')} variant="outline" size="md" icon={<SettingsOutlinedIcon />} onClick={onOpenDevices} />
          <RoundAction aria-label={fullscreen.active ? t('media.exitFullscreen') : t('media.fullscreen')} variant="outline" size="md"
            icon={fullscreen.active ? <FullscreenExitRoundedIcon /> : <FullscreenRoundedIcon />} onClick={fullscreen.onToggle} />
          {floating?.supported ? <RoundAction aria-label={floating.active ? t('media.floatingClose') : t('media.floating')} variant={floating.active ? 'accent' : 'outline'} size="md" icon={<PictureInPictureAltRoundedIcon />} onClick={() => void floating.toggle()} /> : null}
          <RoundAction aria-label={t('media.leave')} variant="accentOutline" size="md" icon={<MovieOutlinedIcon />} onClick={onLeaveMedia} />
        </Stack>
        </HudOverlay>
      ) : (
        <HudStrip aria-label={t('media.showOverlay')} onClick={touch} power={live.power.value} powerTone={live.power.tone}
          target={live.power.target?.label} targetTone={live.power.target?.tone} heartRate={live.heartRate.value} countdown={step.countdown}
          sx={{ left: 8, right: 8, bottom: 'calc(8px + env(safe-area-inset-bottom))' }} />
      )}
      {sheet}
    </Box>
  );
}
