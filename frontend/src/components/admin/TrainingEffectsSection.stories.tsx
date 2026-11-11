import { fn } from 'storybook/test';

import TrainingEffectsSection from './TrainingEffectsSection';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Maintenance widget that recalculates training effects for every activity and shows the result
 * (success / total / failed) or the API error.
 *
 * Used in Settings → Maintenance (`features/settings/tabs/MaintenanceTab.tsx`), wired to a mutation.
 *
 * Key props: `pending`, `data` (last result), `error`, `onRecalculate`.
 *
 * Do: pass the mutation state straight through. Don't: trigger the recalculation automatically —
 * it touches every activity.
 */
const meta = {
  title: 'Components/admin/TrainingEffectsSection',
  component: TrainingEffectsSection,
  args: { pending: false, data: undefined, error: null, onRecalculate: fn() },
} satisfies Meta<typeof TrainingEffectsSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

// a11y todo: the button's CircularProgress spinner has no accessible name (aria-progressbar-name) — component defect.
export const Pending: Story = { parameters: { a11y: { test: 'todo' } }, args: { pending: true } };

export const Done: Story = { args: { data: { total: 415, success: 415, failed: 0 } } };

export const PartialFailure: Story = { args: { data: { total: 415, success: 409, failed: 6 } } };

export const Failed: Story = { args: { error: new Error('Request failed with status code 500') } };
