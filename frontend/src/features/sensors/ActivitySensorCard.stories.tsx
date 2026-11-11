import { sensorQueryKeys } from '@/features/sensors/useSensors';
import { activitySensorQuality } from '@/storybook/fixtures/sensors';

import ActivitySensorCard from './ActivitySensorCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Power and heart-rate trust for one ride (stream verdict, flagged share) with a per-sensor manual
 * override, plus the climb-calibration ratio pill. Shown on the activity detail overview.
 *
 * Data: `useActivitySensorQuality(id)` → `GET /v2/sensors/activities/{id}` (key `['v2','sensors','activity',id]`),
 * `useSetSensorOverride` → `PUT /v2/sensors/activities/{id}/override`.
 * Built from `@/ui` `Widget`, `StatusPill`; MUI select `TextField`.
 *
 * Do: keep "auto" as the first override option. Don't: render without quality data (returns null).
 */
const meta = {
  title: 'Features/sensors/ActivitySensorCard',
  component: ActivitySensorCard,
  args: { activityId: 'demo-ride-1' },
  // a11y todo (component defect): heading-order — sensor names use `subtitle2` (<h6>) right after the Widget title.
  parameters: { a11y: { test: 'todo' }, queryData: [[sensorQueryKeys.activity('demo-ride-1'), activitySensorQuality]] },
} satisfies Meta<typeof ActivitySensorCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const OutOfBand: Story = {
  parameters: {
    queryData: [[sensorQueryKeys.activity('demo-ride-1'), {
      ...activitySensorQuality,
      calibration: { ...activitySensorQuality.calibration, ratio: 1.12, verdict: 'OUT_OF_BAND' },
      power: { trust: 'UNTRUSTED', streamVerdict: 'UNTRUSTED', flaggedShare: 0.18 },
    }]],
  },
};
