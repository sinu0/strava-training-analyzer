import { formValidation } from '@/storybook/fixtures/form';

import FormValidationCard from './FormValidationCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Validity diagnostics of the latest form-model run: split-half reliability, day-to-day persistence,
 * speed/power agreement, TSB correlation, mean deviation by rest days and the class distribution.
 * Bottom of Analysis → Form.
 *
 * Data: `validation` of `useFormModel` → `GET /v2/form/model` (passed as a prop).
 * Built from `@/ui` `Widget`, `Metric` (tone by threshold), `StatusPill`.
 *
 * Do: keep thresholds in the component (tone). Don't: hide weak numbers — the card exists to be honest.
 */
const meta = {
  title: 'Features/form/FormValidationCard',
  component: FormValidationCard,
  args: { validation: formValidation },
  // a11y todo (component defect): heading-order — "rest days" `subtitle2` renders as <h6> after the Widget title.
  parameters: { a11y: { test: 'todo' } },
} satisfies Meta<typeof FormValidationCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WeakSignal: Story = {
  args: {
    validation: {
      ...formValidation,
      splitHalf: { correlation: 0.21, rides: 24, spearmanBrown: 0.35 },
      persistence: [{ gapFromDays: 0, gapToDays: 2, pairs: 12, correlation: 0.02 }],
      speedPowerAgreement: { correlation: 0.11, n: 24 },
      tsb: { correlation: -0.04, n: 24 },
    },
  },
};
