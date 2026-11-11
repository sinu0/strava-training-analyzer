import { sensorQueryKeys } from '@/features/sensors/useSensors';
import { pendingApi } from '@/storybook/fixtures/pendingApi';
import { sensorPeriods } from '@/storybook/fixtures/sensors';

import SensorPeriodsSection from './SensorPeriodsSection';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Sensor reliability periods: detected drift proposals (confirm / reject), the user's periods
 * (trust, strict, status, source) and a form to add a period. Settings → Sensors.
 *
 * Data: `useSensorPeriods` → `GET /v2/sensors/periods` (key `['v2','sensors','periods']`);
 * mutations `POST /v2/sensors/periods`, `PUT /v2/sensors/periods/{id}/status`, `DELETE /v2/sensors/periods/{id}`.
 * Built from `@/ui` `Widget`, `StatusPill`, `LoadingState`, `ErrorState`; `PolishDateField`; MUI form fields.
 *
 * Do: keep proposals in their own card above the list. Don't: let a proposal be deleted — only confirmed or rejected.
 */
const meta = {
  title: 'Features/sensors/SensorPeriodsSection',
  component: SensorPeriodsSection,
  parameters: { queryData: [[sensorQueryKeys.periods, sensorPeriods]] },
} satisfies Meta<typeof SensorPeriodsSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  // a11y todo (component defect): heading-order — period rows use `subtitle2` (<h6>) after the Widget title.
  parameters: { a11y: { test: 'todo' } },
};

export const Empty: Story = {
  // a11y todo (component defect): heading-order — the add-form title is `subtitle2` (<h6>) after the Widget title.
  parameters: { a11y: { test: 'todo' }, queryData: [[sensorQueryKeys.periods, []]] },
};

/** The query never settles (`pendingApi`). */
export const Loading: Story = {
  // a11y todo (component defect): aria-progressbar-name — the @/ui LoadingState / SkeletonCard progress bar has no accessible name.
  parameters: { a11y: { test: 'todo' }, queryData: [] },
  beforeEach: pendingApi,
};
