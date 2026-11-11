import { fn } from 'storybook/test';

import { connectedDevices } from '@/storybook/fixtures/workout';

import DeviceBar from './DeviceBar';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Compact device status in the cockpit header (trainer, heart-rate strap, recording) — tapping it opens
 * `DeviceSheet`.
 *
 * Data: pure props from `useTrainerSession().snapshot.devices` (Bluetooth, no REST).
 * Built from `@/ui` `StatusPill` (tone by connection state) inside an MUI `Button`.
 *
 * Do: keep it one line on phones. Don't: put connect actions here — they live in the sheet.
 */
const meta = {
  title: 'Features/workout/cockpit/DeviceBar',
  component: DeviceBar,
  args: { devices: connectedDevices, recording: true, onOpen: fn() },
} satisfies Meta<typeof DeviceBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Connected: Story = {};

export const Reconnecting: Story = {
  args: { recording: false, devices: { ...connectedDevices, heartRate: { ...connectedDevices.heartRate, state: 'RECONNECTING' } } },
};

export const NoDevices: Story = { args: { devices: {}, recording: false } };
