import { fn } from 'storybook/test';

import { aiStatus, aiStatusUnavailable, aiValidation } from '@/storybook/fixtures/admin';

import AiStatusSection from './AiStatusSection';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * AI module status: provider, knowledge base, note queue and prediction validation as chips, the
 * nightly batch schedule, and buttons to run the prediction batch (all / only missing days).
 * Buttons are disabled unless AI is enabled and the provider is available.
 *
 * Used in Settings → AI (`features/settings/tabs/AiTab.tsx`).
 *
 * Key props: `aiStatus`, `aiValidation`, `runAiBatchPending`, `runAiBatchData`, `runAiBatchError`,
 * `onRunAiBatch(skipToday)`.
 *
 * Do: keep `undefined` for "not loaded" — chips then read "unavailable". Don't: enable the buttons
 * when the provider is down; the batch would only produce failures.
 */
const meta = {
  title: 'Components/admin/AiStatusSection',
  component: AiStatusSection,
  args: {
    aiStatus,
    aiValidation,
    runAiBatchPending: false,
    runAiBatchData: undefined,
    runAiBatchError: null,
    onRunAiBatch: fn(),
  },
} satisfies Meta<typeof AiStatusSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

// a11y todo: the button's CircularProgress spinner has no accessible name (aria-progressbar-name) — component defect.
export const Running: Story = { parameters: { a11y: { test: 'todo' } }, args: { runAiBatchPending: true } };

export const BatchResult: Story = {
  args: { runAiBatchData: { message: 'Batch zakończony', success: 26, skipped: 3, failed: 1 } },
};

export const ProviderUnavailable: Story = {
  args: { aiStatus: aiStatusUnavailable, aiValidation: { status: 'INSUFFICIENT_DATA', validSamples: 8, minimumSamples: 20, meanAccuracy: null } },
};

/** Status not loaded yet / request failed: everything reads "unavailable", buttons disabled. */
export const MissingData: Story = { args: { aiStatus: undefined, aiValidation: undefined } };

export const BatchError: Story = { args: { runAiBatchError: new Error('Provider timeout') } };
