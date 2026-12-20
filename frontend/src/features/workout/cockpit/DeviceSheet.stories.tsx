import { fn } from 'storybook/test';

import { fakeSessionApi, noDevicesSnapshot } from '@/storybook/fixtures/workout';

import DeviceSheet from './DeviceSheet';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Device drawer of the cockpit (right on desktop, bottom sheet on phones): connect / disconnect the
 * smart trainer and the heart-rate strap, their capabilities and battery, and the ride settings (auto-pause, cue volume, in-app recording).
 *
 * Data: `TrainerSessionApi` from `useTrainerSession` (Web Bluetooth or `?sim` simulation, no REST);
 * here a fake api from `@/storybook/fixtures/workout`.
 * Built from `@/ui` `Panel` (inset), `IconBubble`, `StatusPill` and MUI `Drawer`/`Switch`.
 *
 * Do: explain why Bluetooth is unavailable. Don't: allow turning recording off once samples were sent (`recordingLocked`).
 */
const meta = {
  title: 'Features/workout/cockpit/DeviceSheet',
  component: DeviceSheet,
  args: { open: true, onClose: fn(), api: fakeSessionApi(), recording: true, recordingLocked: false, onRecordingChange: fn(), autoPause: true, onAutoPauseChange: fn(), cueVolume: 0.6, onCueVolumeChange: fn() },
} satisfies Meta<typeof DeviceSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Connected: Story = {};

export const Disconnected: Story = { args: { api: fakeSessionApi(noDevicesSnapshot), recording: false } };

export const ConnectingWithError: Story = {
  args: { api: fakeSessionApi(noDevicesSnapshot, { connecting: { trainer: true }, connectError: 'GATT Server is disconnected.' }) },
};

export const BluetoothUnavailable: Story = { args: { api: fakeSessionApi(noDevicesSnapshot, { bluetoothAvailable: false }) } };
