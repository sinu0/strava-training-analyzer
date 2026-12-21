import { fn } from 'storybook/test';

import { buildCockpitModel } from '@/features/workout/cockpit/cockpitModel';
import CockpitView from '@/features/workout/cockpit/CockpitView';
import { cockpitMessages } from '@/features/workout/cockpit/messages';
import { actualPower, sessionSnapshot, workoutExecution } from '@/storybook/fixtures/workout';

import type { MockupCrop } from './crops';
import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * The workout player template: `CockpitView` fed by `buildCockpitModel` from the demo ride (ERG on target, step 2 of 6),
 * fullscreen at the mockup viewport, overlay on `docs/design/redesign/workout-player.webp`. States with a live session
 * (pause, offline, no devices) are in `Features/workout/cockpit/TrainerCockpit`.
 */
const meta = {
  title: 'Reference/Screens/Player',
  component: CockpitView,
  parameters: { layout: 'fullscreen', route: '/workout/execution-1', mockup: { src: 'redesign/workout-player.webp', rect: [0, 0, 1586, 992] } satisfies MockupCrop },
  globals: { viewport: { value: 'mockup' } },
  args: {
    model: buildCockpitModel({
      execution: workoutExecution, snapshot: sessionSnapshot, cue: null, online: true, saving: false, wakeMode: 'ACTIVE',
      recording: true, recordingDegraded: false, actualPower, locale: 'pl-PL', t: cockpitMessages.t,
    }),
    onBack: fn(), onOpenDevices: fn(), onTogglePause: fn(), onPrevious: fn(), onSkip: fn(), onIntensity: fn(), onAbort: fn(), onMode: fn(), onHrTarget: fn(), onResistance: fn(),
  },
} satisfies Meta<typeof CockpitView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Riding: Story = {};

/** Phone in portrait (on the handlebar or the stem): power across the width, the body scrolls, the controls stay below it. */
export const Phone: Story = {
  parameters: { mockup: null },
  globals: { viewport: { value: 'mobile2', isRotated: false } },
};
