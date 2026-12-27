import BluetoothDisabledIcon from '@mui/icons-material/BluetoothDisabled';
import BoltIcon from '@mui/icons-material/Bolt';
import CloseIcon from '@mui/icons-material/Close';
import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import FavoriteIcon from '@mui/icons-material/Favorite';
import { Alert, Box, Button, CircularProgress, Drawer, FormControlLabel, IconButton, Slider, Stack, Switch, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useId } from 'react';

import { IconBubble, Panel, StatusPill } from '@/ui';

import { DEVICE_TITLE, deviceStateText, deviceTone } from './deviceLabels';
import { cockpitMessages } from './messages';
import { spinDownActive, type DeviceKind, type DeviceStatus } from '../devices/types';
import { playTone } from '../stepCues';

import type { TrainerSessionApi } from '../devices/useTrainerSession';

function capabilityPills(status: DeviceStatus) {
  const { capabilities } = status;
  return [
    capabilities.erg && cockpitMessages.t('deviceSheet.capabilities.erg'),
    capabilities.resistance && cockpitMessages.t('deviceSheet.capabilities.resistance'),
    capabilities.power && cockpitMessages.t('deviceSheet.capabilities.power'),
    capabilities.cadence && cockpitMessages.t('deviceSheet.capabilities.cadence'),
    capabilities.heartRate && cockpitMessages.t('deviceSheet.capabilities.heartRate'),
  ].filter((value): value is string => Boolean(value));
}

const DEVICE_ICON = { trainer: <DirectionsBikeIcon />, heartRate: <FavoriteIcon />, powerMeter: <BoltIcon /> };
const FALLBACK_NAME = { trainer: 'deviceSheet.trainerFallbackName', heartRate: 'deviceSheet.hrFallbackName', powerMeter: 'deviceSheet.powerMeterFallbackName' } as const;

function DeviceCard({ kind, api, calibrationLocked = false }: { kind: DeviceKind; api: TrainerSessionApi; calibrationLocked?: boolean }) {
  const t = cockpitMessages.useT();
  const status = api.snapshot.devices[kind];
  const { power } = api.snapshot;
  const connected = status && status.state !== 'IDLE';
  const busy = Boolean(api.connecting[kind]);
  return (
    <Panel variant="inset">
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <IconBubble tone={deviceTone(status)}>{DEVICE_ICON[kind]}</IconBubble>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle1" component="h3">{DEVICE_TITLE[kind]}</Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {status?.name ?? t(FALLBACK_NAME[kind])} · {deviceStateText(status)}
          </Typography>
        </Box>
        {connected ? (
          <Button size="small" onClick={() => void api.disconnect(kind)}>{t('deviceSheet.disconnect')}</Button>
        ) : (
          <Button size="small" variant="contained" disabled={busy} onClick={() => void api.connect(kind)} startIcon={busy ? <CircularProgress size={14} color="inherit" /> : undefined}>
            {t('deviceSheet.connect')}
          </Button>
        )}
      </Stack>
      {status ? (
        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.25 }}>
          {status.batteryPct != null ? <StatusPill size="sm" label={t('deviceSheet.battery', { pct: status.batteryPct })} tone={status.batteryPct < 20 ? 'warning' : 'neutral'} /> : null}
          {capabilityPills(status).map((label) => <StatusPill key={label} size="sm" variant="outline" label={label} />)}
        </Stack>
      ) : null}
      {status?.error ? <Alert severity="warning" sx={{ mt: 1.25 }}>{status.error}</Alert> : null}
      {kind === 'powerMeter' ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.25 }}>
          {power.powerMeter != null && power.trainer != null
            ? t('deviceSheet.powerCompare', { pedals: power.powerMeter, trainer: power.trainer })
            : t('deviceSheet.powerMeterHint')}
        </Typography>
      ) : null}
      {kind === 'trainer' ? <TrainerCalibration api={api} locked={calibrationLocked} /> : null}
    </Panel>
  );
}

/** Spin-down calibration of a connected trainer: one button, then what to do now, step by step. */
function TrainerCalibration({ api, locked }: { api: TrainerSessionApi; locked: boolean }) {
  const t = cockpitMessages.useT();
  const status = api.snapshot.devices.trainer;
  if (status?.state !== 'CONNECTED') return null;
  if (!status.capabilities.spinDown) {
    return <Typography variant="body2" color="text.secondary" sx={{ mt: 1.25 }}>{t('deviceSheet.calibration.unsupported')}</Typography>;
  }
  const state = status.spinDown ?? null;
  const active = spinDownActive(state);
  const speed = api.snapshot.live.speedKph;
  return (
    <Box sx={{ mt: 1.5 }}>
      <Typography variant="subtitle2" component="h4">{t('deviceSheet.calibration.title')}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
        {locked && !active ? t('deviceSheet.calibration.locked') : t('deviceSheet.calibration.hint')}
      </Typography>
      {state?.phase === 'starting' ? <Alert severity="info" sx={{ mt: 1 }}>{t('deviceSheet.calibration.starting')}</Alert> : null}
      {state?.phase === 'speedUp' ? (
        <Alert severity="info" sx={{ mt: 1 }}>
          {state.targetKph ? t('deviceSheet.calibration.speedUp', { speed: Math.ceil(state.targetKph.high) }) : t('deviceSheet.calibration.speedUpNoTarget')}
          {speed != null ? ` ${t('deviceSheet.calibration.currentSpeed', { speed: Math.round(speed) })}` : null}
        </Alert>
      ) : null}
      {state?.phase === 'coast' ? <Alert severity="warning" sx={{ mt: 1 }}>{t('deviceSheet.calibration.coast')}</Alert> : null}
      {state?.phase === 'done' ? <Alert severity="success" sx={{ mt: 1 }}>{t('deviceSheet.calibration.done')}</Alert> : null}
      {state?.phase === 'failed' ? <Alert severity="error" sx={{ mt: 1 }}>{state.message}</Alert> : null}
      <Button size="small" variant="outlined" sx={{ mt: 1 }} disabled={locked || active} onClick={() => void api.startSpinDown()}
        startIcon={active ? <CircularProgress size={14} color="inherit" /> : undefined}>
        {state && !active ? t('deviceSheet.calibration.again') : t('deviceSheet.calibration.start')}
      </Button>
    </Box>
  );
}

interface DeviceSheetProps {
  open: boolean;
  onClose(): void;
  api: TrainerSessionApi;
  recording: boolean;
  onRecordingChange(value: boolean): void;
  recordingLocked: boolean;
  autoPause: boolean;
  onAutoPauseChange(value: boolean): void;
  cueVolume: number;
  onCueVolumeChange(value: number): void;
  /** The ride is running: calibration waits for a pause (pedalling through it would also move the clock). */
  calibrationLocked?: boolean;
}

/** Pairing and device health, plus the ride settings (auto-pause, cue volume, in-app recording). */
export default function DeviceSheet({ open, onClose, api, recording, onRecordingChange, recordingLocked, autoPause, onAutoPauseChange, cueVolume, onCueVolumeChange, calibrationLocked = false }: DeviceSheetProps) {
  const t = cockpitMessages.useT();
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up('md'));
  const titleId = useId();
  const volumeId = useId();
  const unsupported = api.sourceKind === 'bluetooth' && api.bluetoothAvailable === false;

  return (
    <Drawer anchor={wide ? 'right' : 'bottom'} open={open} onClose={onClose} slotProps={{ paper: { 'aria-labelledby': titleId, sx: { width: wide ? 420 : 'auto', maxHeight: wide ? '100%' : '88dvh', p: 2.5 } } }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography id={titleId} variant="h5" component="h2">{t('deviceSheet.title')}</Typography>
        <IconButton aria-label={t('deviceSheet.close')} onClick={onClose}><CloseIcon /></IconButton>
      </Stack>
      {api.sourceKind === 'simulation' ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t('deviceSheet.demoIntro')} <code>?devices=sim</code> {t('deviceSheet.demoSuffix')}
        </Alert>
      ) : null}
      {unsupported ? (
        <Alert severity="warning" icon={<BluetoothDisabledIcon />} sx={{ mb: 2 }}>
          {t('deviceSheet.unsupportedIntro')}
          {' '}<code>chrome://flags/#enable-web-bluetooth</code>{t('deviceSheet.unsupportedMiddle')}
          {' '}<a href="?devices=sim">{t('deviceSheet.demoModeLink')}</a>.
        </Alert>
      ) : null}
      <Stack spacing={1.5}>
        <DeviceCard kind="trainer" api={api} calibrationLocked={calibrationLocked} />
        <DeviceCard kind="heartRate" api={api} />
        <DeviceCard kind="powerMeter" api={api} />
      </Stack>
      {api.connectError ? <Alert severity="error" sx={{ mt: 2 }}>{api.connectError}</Alert> : null}
      <Alert severity="info" variant="outlined" sx={{ mt: 2 }}>
        {t('deviceSheet.garminNote')}
      </Alert>
      <Panel variant="inset" sx={{ mt: 2 }}>
        <FormControlLabel
          control={<Switch checked={autoPause} onChange={(event) => onAutoPauseChange(event.target.checked)} />}
          label={t('deviceSheet.autoPauseSwitch')}
        />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {t('deviceSheet.autoPauseHint')}
        </Typography>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mt: 2 }}>
          <Typography id={volumeId} variant="body2" sx={{ flexShrink: 0 }}>{t('deviceSheet.cueVolume')}</Typography>
          <Slider aria-labelledby={volumeId} min={0} max={1} step={0.1} value={cueVolume}
            valueLabelDisplay="auto" valueLabelFormat={(value) => `${Math.round(value * 100)}%`}
            onChange={(_, value) => onCueVolumeChange(value as number)}
            onChangeCommitted={(_, value) => playTone(value as number)} />
        </Stack>
      </Panel>
      <Panel variant="inset" sx={{ mt: 2 }}>
        <FormControlLabel
          control={<Switch checked={recording} disabled={recordingLocked} onChange={(event) => onRecordingChange(event.target.checked)} />}
          label={t('deviceSheet.recordSwitch')}
        />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {t('deviceSheet.recordHint')}
        </Typography>
      </Panel>
    </Drawer>
  );
}
