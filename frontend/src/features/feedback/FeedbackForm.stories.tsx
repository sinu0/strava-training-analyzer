import { fn } from 'storybook/test';

import { activityFeedback } from '@/storybook/fixtures/feedback';

import FeedbackForm from './FeedbackForm';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Session RPE form: Borg CR-10 radio grid with verbal anchors (5 columns on phones, 10 on desktop),
 * optional leg freshness (1–5), note, save / cancel. Presentational — callers own saving
 * (`ActivityFeedbackCard`, `RpeRequiredDialog`, the workout summary).
 *
 * Built from MUI `Button` radio groups, `TextField`, `Alert`.
 *
 * Do: keep each value a labelled `role="radio"`. Don't: enable save before an RPE is chosen.
 */
const meta = {
  title: 'Features/feedback/FeedbackForm',
  component: FeedbackForm,
  args: { saving: false, error: false, onSubmit: fn(), onCancel: fn() },
} satisfies Meta<typeof FeedbackForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const Prefilled: Story = { args: { initial: activityFeedback } };

export const Saving: Story = { args: { initial: activityFeedback, saving: true } };

export const SaveError: Story = { args: { initial: activityFeedback, error: true } };
