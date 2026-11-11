import { fn } from 'storybook/test';

import PolishDateField from './PolishDateField';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Text field for dates typed as `dd.mm.rrrr` (also `-` or `/`). Keeps the value as ISO `yyyy-mm-dd`;
 * commits on blur or Enter, reverts an invalid entry to the last valid value, empty → `''`.
 *
 * Used for date ranges in `HistoryPage`, `AnalysisPage`, `PlanPage` and `SensorPeriodsSection`.
 *
 * Key props: `value` (ISO), `onChange(iso)`, plus any `TextField` prop except `type`/`value`/`onChange`.
 *
 * Do: keep state as ISO and let the field format it. Don't: switch it to `type="date"` — the native
 * picker ignores the Polish format in many browsers.
 */
const meta = {
  title: 'Components/common/PolishDateField',
  component: PolishDateField,
  args: { label: 'Od', size: 'small', value: '2026-11-03', onChange: fn() },
} satisfies Meta<typeof PolishDateField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** No date chosen: the placeholder shows the expected format. */
export const Empty: Story = { args: { value: '', slotProps: { inputLabel: { shrink: true } } } };
