import { fn } from 'storybook/test';

import { connectedDevices } from '@/storybook/fixtures/workout';

import ControlModeSwitch from './ControlModeSwitch';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Trainer control mode: ERG (trainer holds the target watts), resistance (slider 0–100 %) or free ride.
 * Modes the connected trainer cannot do are disabled.
 *
 * Data: pure props from `useTrainerSession` (`snapshot.mode`, `resistancePct`, `devices.trainer`),
 * callbacks `api.setMode` / `api.setResistance` (Bluetooth FTMS, no REST).
 * Built from `@/ui` `Widget`, `StatusPill` and MUI `ToggleButtonGroup`/`Slider` (themed in `theme.ts`).
 *
 * Do: show the applied ERG target. Don't: enable ERG without a trainer that reports the capability.
 */
const meta = {
  title: 'Features/workout/cockpit/ControlModeSwitch',
  component: ControlModeSwitch,
  args: { mode: 'erg', resistancePct: 30, trainer: connectedDevices.trainer, targetWatts: 273, onMode: fn(), onResistance: fn() },
} satisfies Meta<typeof ControlModeSwitch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Erg: Story = {};

export const Resistance: Story = { args: { mode: 'resistance', resistancePct: 45 } };

export const NoTrainer: Story = { args: { mode: 'free', trainer: undefined, targetWatts: null } };
