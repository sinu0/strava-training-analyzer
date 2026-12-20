import AddRoundedIcon from '@mui/icons-material/AddRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import FullscreenExitRoundedIcon from '@mui/icons-material/FullscreenExitRounded';
import FullscreenRoundedIcon from '@mui/icons-material/FullscreenRounded';
import LoopRoundedIcon from '@mui/icons-material/LoopRounded';
import MovieOutlinedIcon from '@mui/icons-material/MovieOutlined';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import SkipNextRoundedIcon from '@mui/icons-material/SkipNextRounded';
import { Alert, Box, Divider, Stack, Typography } from '@mui/material';
import { type ReactNode } from 'react';

import { PlayerReadout, PowerProfileThumb, RoundAction, StatusPill, StepProgress } from '@/ui';

import { cockpitMessages } from './messages';

import type { CockpitViewModel } from './cockpitModel';

/** Phone on the handlebar in landscape (also a half-width split window): media left, band as a column on the right. */
const SHORT_LANDSCAPE = '@media (orientation: landscape) and (max-height: 520px)';

export interface CockpitMediaViewProps {
  model: CockpitViewModel;
  /** The media area (`MediaDock`); nothing of the band overlaps it. */
  media: ReactNode;
  /** Device pairing sheet. */
  sheet?: ReactNode;
  fullscreen: { active: boolean; onToggle(): void };
  onLeaveMedia(): void;
  onOpenDevices(): void;
  onTogglePause(): void;
  onSkip(): void;
  onIntensity(delta: number): void;
}

/**
 * Media mode of the trainer cockpit: the content fills the page and the numbers sit in a compact band beside it (below in
 * portrait, to the right in short landscape) — power with target, step countdown, next, HR, cadence, time, a thin profile and
 * the transport controls. Props only; works from ~360 px wide so it fits one half of Android split screen.
 */
export default function CockpitMediaView({ model, media, sheet, fullscreen, onLeaveMedia, onOpenDevices, onTogglePause, onSkip, onIntensity }: CockpitMediaViewProps) {
  const t = cockpitMessages.useT();
  const { live, step, dock, stats } = model;
  const time = stats.find((s) => s.key === 'time');
  return (
    <Box sx={{ height: '100dvh', overflow: 'hidden', display: 'flex', flexDirection: 'column', [SHORT_LANDSCAPE]: { flexDirection: 'row' } }}>
      <Box component="section" aria-label={t('media.frameTitle')} sx={{ flex: 1, minWidth: 0, minHeight: 200, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
        {media}
      </Box>
      <Divider sx={{ [SHORT_LANDSCAPE]: { display: 'none' } }} />
      <Divider orientation="vertical" flexItem sx={{ display: 'none', [SHORT_LANDSCAPE]: { display: 'block' } }} />
      <Box component="section" aria-label={t('media.band')} sx={{
        flex: '0 1 auto', minWidth: 0, overflowY: 'auto', px: 1.5, pt: 1, pb: 'calc(8px + env(safe-area-inset-bottom))',
        [SHORT_LANDSCAPE]: { flex: '0 0 min(46%, 340px)' },
      }}>
        {model.controlError ? <Alert severity="warning" sx={{ mb: 1 }}>{model.controlError}</Alert> : null}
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
          <RoundAction aria-label={t('media.leave')} variant="accentOutline" size="md" icon={<MovieOutlinedIcon />} onClick={onLeaveMedia} />
        </Stack>
      </Box>
      {sheet}
    </Box>
  );
}
