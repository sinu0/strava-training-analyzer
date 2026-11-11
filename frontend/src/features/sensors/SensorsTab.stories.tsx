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
  parameters: { queryData: sensorQueries() },
} satisfies Meta<typeof SensorsTab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
