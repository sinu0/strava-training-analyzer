import { ThemeProvider } from '@mui/material/styles';
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { connectedDevices, fakeSessionApi, sessionSnapshot } from '@/storybook/fixtures/workout';
import theme from '@/theme/theme';

import DeviceSheet from '../DeviceSheet';

import type { SpinDownState } from '../../devices/types';

function renderSheet(spinDown: SpinDownState | null, { locked = false, supported = true } = {}) {
  const trainer = { ...connectedDevices.trainer, spinDown, capabilities: { ...connectedDevices.trainer.capabilities, spinDown: supported } };
  const api = fakeSessionApi({ ...sessionSnapshot, devices: { ...connectedDevices, trainer } });
  render(
    <ThemeProvider theme={theme}>
      <DeviceSheet open onClose={() => undefined} api={api} recording={false} recordingLocked={false} onRecordingChange={() => undefined}
        autoPause onAutoPauseChange={() => undefined} cueVolume={0.5} onCueVolumeChange={() => undefined} calibrationLocked={locked} />
    </ThemeProvider>,
  );
  return api;
}

describe('trainer calibration in the device sheet', () => {
  it('starts a spin-down from the trainer card', () => {
    const api = renderSheet(null);
    fireEvent.click(screen.getByRole('button', { name: 'Kalibruj' }));
    expect(api.startSpinDown).toHaveBeenCalled();
  });

  it('tells the rider what to do in each phase', () => {
    renderSheet({ phase: 'speedUp', targetKph: { low: 25, high: 34.5 } });
    expect(screen.getByText(/Rozpędź się powyżej 35 km\/h/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kalibruj' })).toBeDisabled();
  });

  it('shows the result and offers another run', () => {
    renderSheet({ phase: 'failed', message: 'Kalibracja nieudana' });
    expect(screen.getByText('Kalibracja nieudana')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kalibruj ponownie' })).toBeEnabled();
  });

  it('waits for a pause while the ride runs', () => {
    renderSheet(null, { locked: true });
    expect(screen.getByText('Wstrzymaj trening, aby skalibrować trenażer.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kalibruj' })).toBeDisabled();
  });

  it('explains a trainer without Bluetooth calibration', () => {
    renderSheet(null, { supported: false });
    expect(screen.getByText(/nie obsługuje kalibracji przez Bluetooth/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kalibruj' })).toBeNull();
  });
});
