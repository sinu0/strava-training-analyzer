import { belowTargetSnapshot, noDevicesSnapshot, sessionSnapshot } from '@/storybook/fixtures/workout';

import LiveMetricCluster from './LiveMetricCluster';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Hero numbers of the cockpit: 3 s power against the ERG target with compliance, heart rate, cadence,
 * plus step and session averages.
 *
 * Data: pure props from `useTrainerSession().snapshot` (`live`, `metrics`, `target`, `compliance`; Bluetooth, no REST).
 * Built from the feature's `BigReadout` (display italic, sized on `vmin`) and `@/ui` `StatusPill` (compliance tone).
 *
 * Do: keep power the largest number. Don't: show averages with decimals — riders read it at a glance.
 */
const meta = {
  title: 'Features/workout/cockpit/LiveMetricCluster',
  component: LiveMetricCluster,
  args: {
    live: sessionSnapshot.live, step: sessionSnapshot.metrics.step, session: sessionSnapshot.metrics.session,
    target: sessionSnapshot.target, compliance: sessionSnapshot.compliance,
  },
} satisfies Meta<typeof LiveMetricCluster>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OnTarget: Story = {};

export const BelowTarget: Story = { args: { live: belowTargetSnapshot.live, compliance: 'below' } };

export const NoSignal: Story = {
  args: { live: noDevicesSnapshot.live, step: noDevicesSnapshot.metrics.step, session: noDevicesSnapshot.metrics.session, target: null, compliance: 'unknown' },
};
