import { sensorQueries } from '@/storybook/fixtures/sensors';

import SensorsTab from './SensorsTab';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Settings → Sensors tab: `SensorPeriodsSection` (periods + proposals + add form) above `CalibrationChart`.
 *
 * Data: `useSensorPeriods`, `useCalibration` (`features/sensors/useSensors.ts`) →
 * `GET /v2/sensors/periods`, `GET /v2/sensors/calibration`.
 *
 * Do: compose only those two sections. Don't: add per-activity controls here (they live on the activity page).
 */
const meta = {
  title: 'Features/sensors/SensorsTab',
  component: SensorsTab,
  // a11y todo (component defect): heading-order — subtitle2/subtitle1/h6 Typography renders as <h6> after a higher-level title.
  parameters: { a11y: { test: 'todo' }, queryData: sensorQueries() },
} satisfies Meta<typeof SensorsTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
