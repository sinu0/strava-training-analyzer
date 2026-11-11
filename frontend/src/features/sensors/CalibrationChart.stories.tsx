import { sensorQueryKeys } from '@/features/sensors/useSensors';
import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { calibrationPoints } from '@/storybook/fixtures/sensors';

import CalibrationChart from './CalibrationChart';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Climb calibration: measured / physics power ratio per ride over time with the ±8 % agreement band;
 * pills show the latest system mass and the out-of-band count. Settings → Sensors.
 *
 * Data: `useCalibration` → `GET /v2/sensors/calibration` (key `['v2','sensors','calibration']`).
 * Built from `@/ui` `ChartFrame` (loading / error / empty states), `StatusPill`, Recharts + `useChartVisuals`.
 *
 * Do: keep the band and the 1.0 line. Don't: add a y-axis auto range — the fixed 0.6–1.4 keeps rides comparable.
 */
const meta = {
  title: 'Features/sensors/CalibrationChart',
  component: CalibrationChart,
  parameters: { queryData: [[sensorQueryKeys.calibration, calibrationPoints]] },
} satisfies Meta<typeof CalibrationChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = {
  // a11y todo (component defect): heading-order — the ChartFrame empty state title is `subtitle1` (<h6>).
  parameters: { a11y: { test: 'todo' }, queryData: [[sensorQueryKeys.calibration, []]] },
};

/** The query never settles (`pendingApi`). */
export const Loading: Story = {
  // a11y todo (component defect): aria-progressbar-name — the @/ui LoadingState / MUI LinearProgress bar has no accessible name.
  parameters: { a11y: { test: 'todo' }, queryData: [] },
  beforeEach: pendingApi,
};
