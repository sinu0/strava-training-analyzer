import { ThemeProvider } from '@mui/material/styles';
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { actualPower, sessionSnapshot, workoutExecution } from '@/storybook/fixtures/workout';
import theme from '@/theme/theme';

import CockpitMediaView from '../CockpitMediaView';
import { buildCockpitModel } from '../cockpitModel';
import { cockpitMessages } from '../messages';

const model = buildCockpitModel({
  execution: workoutExecution, snapshot: sessionSnapshot, cue: null, online: true, saving: false, wakeMode: 'ACTIVE',
  recording: true, recordingDegraded: false, actualPower, locale: 'pl-PL', t: cockpitMessages.t,
});

describe('CockpitMediaView', () => {
  it('shows the band numbers next to the media and wires the controls', () => {
    const on = { onLeaveMedia: vi.fn(), onOpenDevices: vi.fn(), onTogglePause: vi.fn(), onSkip: vi.fn(), onIntensity: vi.fn(), onToggle: vi.fn() };
    render(
      <ThemeProvider theme={theme}>
        <CockpitMediaView model={model} media={<p>player</p>} fullscreen={{ active: false, onToggle: on.onToggle }} {...on} />
      </ThemeProvider>,
    );
    expect(screen.getByText('player')).toBeInTheDocument();
    expect(screen.getByText('271')).toBeInTheDocument(); // power
    expect(screen.getByText('cel 273 W · w celu')).toBeInTheDocument();
    expect(screen.getByText('156')).toBeInTheDocument(); // heart rate
    expect(screen.getByText('5:48')).toBeInTheDocument(); // step countdown
    expect(screen.getByText('Próg 1')).toBeInTheDocument();
    expect(screen.getByText(/Następny: Przerwa/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Pauza' }));
    fireEvent.click(screen.getByRole('button', { name: 'Intensywność +5%' }));
    fireEvent.click(screen.getByRole('button', { name: 'Wyjdź z trybu mediów' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pełny ekran' }));
    expect(on.onTogglePause).toHaveBeenCalled();
    expect(on.onIntensity).toHaveBeenCalledWith(5);
    expect(on.onLeaveMedia).toHaveBeenCalled();
    expect(on.onToggle).toHaveBeenCalled();
  });
});
