import { fn } from 'storybook/test';

import { disabledFormModel, failedFormModel, formModel, trainingFormModel, untrainedFormModel } from '@/storybook/fixtures/form';

import { FormModelCard } from './FormModelCard';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Day-form model card: status pill, version / trained date / row count, per-target champion vs
 * baseline MAE, and the train / retrain action. Used on `/data` and in Analysis → Form.
 *
 * Data (default export `FormModelSection`): `useFormModel` → `GET /v2/form/model` (key `['v2','form','model']`,
 * polls every 3 s while training) and `useTrainFormModel` → `POST /v2/form/jobs`. These stories render the
 * presentational `FormModelCard` with props.
 * Built from `@/ui` `Widget`, `Metric`, `StatusPill`; MUI `LinearProgress`, `Alert`, `Button`.
 *
 * Do: show "not trusted" honestly when the champion does not beat the baseline. Don't: offer training when the model is disabled.
 */
const meta = {
  title: 'Features/form/FormModelCard',
  component: FormModelCard,
  args: { model: formModel, training: false, onTrain: fn(), trainPending: false, trainError: false },
  // a11y todo (component defect): heading-order — target rows use `subtitle2` (<h6>) right after the Widget title.
  parameters: { a11y: { test: 'todo' } },
} satisfies Meta<typeof FormModelCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Trained: Story = {};

export const Training: Story = { args: { model: trainingFormModel, training: true } };

export const NeverTrained: Story = { args: { model: untrainedFormModel } };

export const Disabled: Story = { args: { model: disabledFormModel } };

export const Failed: Story = { args: { model: failedFormModel, trainError: true } };
