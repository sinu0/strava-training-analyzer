import { Box, Slider, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';

import { StatusPill } from '@/ui';

import { cockpitMessages } from './messages';

import type { ControlMode } from '../devices/trainerSession';
import type { DeviceStatus } from '../devices/types';

interface ControlModeSwitchProps {
  mode: ControlMode;
  resistancePct: number;
  trainer: DeviceStatus | undefined;
  targetWatts: number | null;
  onMode(mode: ControlMode): void;
  onResistance(percent: number): void;
}

/** ERG, manual resistance or free ride — how the trainer is driven. */
export default function ControlModeSwitch({ mode, resistancePct, trainer, targetWatts, onMode, onResistance }: ControlModeSwitchProps) {
  const t = cockpitMessages.useT();
  const connected = trainer?.state === 'CONNECTED';
  const canErg = Boolean(connected && trainer?.capabilities.erg);
  const canResistance = Boolean(connected && trainer?.capabilities.resistance);
  const appliedWatts = trainer?.targetWatts ?? null;

  return (
    <Box component="section" aria-label={t('controlMode.title')}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={{ xs: 1.5, md: 2 }} sx={{ alignItems: { md: 'center' } }}>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={mode}
          onChange={(_, value: ControlMode | null) => value && onMode(value)}
          aria-label={t('controlMode.ariaLabel')}
          sx={{ flexShrink: 0, '& .MuiToggleButton-root': { minWidth: 88, minHeight: 44 } }}
        >
          <ToggleButton value="erg" disabled={!canErg}>ERG</ToggleButton>
          <ToggleButton value="resistance" disabled={!canResistance}>{t('controlMode.resistance')}</ToggleButton>
          <ToggleButton value="free">{t('controlMode.free')}</ToggleButton>
        </ToggleButtonGroup>
        <Typography variant="body2" sx={{ color: 'text.secondary', flex: 1, minWidth: 0 }}>
          {!connected ? t('controlMode.needsConnection')
            : mode === 'erg' ? (targetWatts != null ? t('controlMode.ergHoldsTarget', { watts: targetWatts }) : t('controlMode.ergNoTarget'))
              : mode === 'resistance' ? t('controlMode.resistanceHint')
                : t('controlMode.freeHint')}
        </Typography>
        {mode === 'erg' && appliedWatts != null
          ? <Box sx={{ flexShrink: 0 }}><StatusPill size="sm" tone="primary" variant="outline" dot label={t('controlMode.ergBadge', { watts: appliedWatts })} /></Box>
          : null}
      </Stack>
      {mode === 'resistance' ? (
        <Box sx={{ maxWidth: 420, mt: 1.5 }}>
          <Typography id="resistance-label" variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>{t('controlMode.resistancePct', { pct: resistancePct })}</Typography>
          <Slider value={resistancePct} min={0} max={100} step={5} onChange={(_, value) => onResistance(value as number)} aria-labelledby="resistance-label" />
        </Box>
      ) : null}
    </Box>
  );
}
